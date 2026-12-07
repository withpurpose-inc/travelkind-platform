// The trigger route against a real database and the mail catcher: `trigger` job
// mode from end to end (docs/07, M0).
import { setTimeout as wait } from "node:timers/promises";
import { after } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/jobs/run/route";
import { afterResponse } from "@/server/after-response";
import { closeServices, getServices } from "@/server/services";
import { ABSENT_DATABASE } from "../../../../tools/failing-database";
import { passTime } from "../../../../tools/queue-time";
import { HELD, scriptedServer } from "../../../../tools/scripted-mail-server";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { query } from "../../../../tools/test-database";

vi.mock("next/server", () => ({ after: vi.fn() }));

const PATIENCE = { timeout: 10_000, interval: 100 };

// A run's time, counted from the call: long enough for a busy machine to take up
// the first job within it.
const RUN_SECONDS = 5;

let app: Awaited<ReturnType<typeof createTestApp>>;

// An app in the given job mode, with this process's settings pointing at it.
async function setUp(mode = "trigger") {
  app = await createTestApp({ JOBS_MODE: mode, JOB_TRIGGER_SECRET: TRIGGER_SECRET });
  for (const [name, value] of Object.entries(app.env)) vi.stubEnv(name, value);
}

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  try {
    await closeServices();
  } finally {
    await app.drop();
  }
});

const call = (authorization: string | null = `Bearer ${TRIGGER_SECRET}`) =>
  POST(
    new Request("http://app.test/api/jobs/run", {
      method: "POST",
      headers: authorization === null ? {} : { Authorization: authorization },
    }),
  );

const sent = () =>
  vi.waitFor(async () => expect(await app.mail.caught()).toHaveLength(1), PATIENCE);

describe("the trigger", () => {
  it("sends a queued test email, and says nothing about it", async () => {
    await setUp();
    await app.sendTestEmail();
    const response = await call();
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    await sent();
    expect(await app.statuses()).toEqual([{ status: "sent" }]);
  });

  it("logs a message it could not deliver", async () => {
    await setUp();
    // Nothing listens on port 1.
    vi.stubEnv("SMTP_PORT", "1");
    const logged = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    await app.sendTestEmail();
    // Its last attempt.
    await query(app.url, "UPDATE pgboss.job SET retry_limit = 0");
    expect((await call()).status).toBe(204);
    expect(await app.statuses()).toEqual([{ status: "failed" }]);
    expect(logged).toHaveBeenCalledOnce();
    expect(String(logged.mock.calls[0][0])).toContain("could not be delivered");
    logged.mockRestore();
  });

  it("answers 500 when a run fails, and logs why", async () => {
    await setUp();
    vi.stubEnv("DATABASE_URL", ABSENT_DATABASE);
    const logged = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const response = await call();
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("");
    expect(logged).toHaveBeenCalledOnce();
    expect(String(logged.mock.calls[0][0])).toContain("ECONNREFUSED");
    logged.mockRestore();
  });

  it("answers once the job in progress is done, starting no other after its time", async () => {
    await setUp();
    const server = await scriptedServer({ message: HELD });
    try {
      vi.stubEnv("SMTP_PORT", String(server.port));
      vi.stubEnv("JOB_RUN_SECONDS", String(RUN_SECONDS));
      await app.sendTestEmail();
      await app.sendTestEmail();
      const answered = vi.fn();
      const response = call().then((answer) => {
        answered();
        return answer;
      });
      await vi.waitFor(() => expect(server.holding()).toBe(1), PATIENCE);
      // The run began before the message was held, so its time is over after this,
      // with that message still being sent.
      await wait(RUN_SECONDS * 1000 + 500);
      expect(answered).not.toHaveBeenCalled();
      server.release();
      expect((await response).status).toBe(204);
      // Nothing is left half done.
      const states = (await app.jobs()).map(({ state }) => state).sort();
      expect(states).toEqual(["completed", "created"]);
    } finally {
      await server.close();
    }
  });

  it("maintains the queue as it runs", async () => {
    await setUp();
    await app.sendTestEmail();
    await call();
    // Longer than a finished job is kept.
    await passTime(app.url, "8 days");
    await call();
    expect(await app.jobs()).toEqual([]);
  });

  it.each([
    ["no header", null],
    ["a wrong secret", "Bearer not-the-secret-but-just-as-long-as-it"],
  ])("answers 401 to a call with %s, and runs nothing", async (_, authorization) => {
    await setUp();
    await app.sendTestEmail();
    const response = await call(authorization);
    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
    expect(await response.text()).toBe("");
    expect(await app.jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });

  it("is not there in worker job mode, even with the secret", async () => {
    await setUp("worker");
    await app.sendTestEmail();
    const response = await call();
    expect(response.status).toBe(404);
    expect(response.headers.get("WWW-Authenticate")).toBeNull();
    expect(await app.jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });

  it("stops at ten runs a minute, whatever strangers do", async () => {
    await setUp();
    for (let time = 0; time < 12; time += 1) await call("Bearer a-guess");
    const statusesSeen: number[] = [];
    for (let time = 0; time < 11; time += 1) statusesSeen.push((await call()).status);
    expect(statusesSeen).toEqual([...Array<number>(10).fill(204), 429]);
    await app.sendTestEmail();
    expect((await call()).status).toBe(429);
    expect(await app.jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });
});

describe("a run after a response", () => {
  // Calls what was left to be done once the response was sent.
  const respond = async () => {
    const [[task]] = vi.mocked(after).mock.calls;
    if (typeof task !== "function") throw new Error("nothing was left to do");
    await task();
  };

  // As signing in does: saves a message and its job, and leaves the run.
  const askToRegister = () =>
    getServices().account.register({ email: app.recipient, role: "volunteer" }, "203.0.113.7");

  it("sends what was queued, once the response is out", async () => {
    await setUp();
    await expect(askToRegister()).resolves.toEqual({ outcome: "sent" });
    expect(after).toHaveBeenCalledOnce();
    // Nothing is started while the response is still to be sent, however long
    // that takes.
    await wait(1000);
    expect(await app.jobs()).toEqual([{ name: "email.auth", state: "created" }]);
    await respond();
    await sent();
  });

  it("logs a run after a response that fails, and raises nothing", async () => {
    await setUp();
    const logged = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    afterResponse(() => Promise.reject(new Error("the run broke")));
    await expect(respond()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledOnce();
    expect(String(logged.mock.calls[0][0])).toContain("the run broke");
    logged.mockRestore();
  });

  it("leaves the work to the worker in worker job mode", async () => {
    await setUp("worker");
    await askToRegister();
    await respond();
    expect(await app.jobs()).toEqual([{ name: "email.auth", state: "created" }]);
  });
});
