// The trigger route against a real database and the mail catcher: `trigger` job
// mode from end to end (docs/07, M0).
import { after } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/jobs/run/route";
import { runJobsAfterResponse } from "@/server/jobs";
import { closeServices, getServices } from "@/server/services";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { query } from "../../../../tools/test-database";

vi.mock("next/server", () => ({ after: vi.fn() }));

const PATIENCE = { timeout: 10_000, interval: 100 };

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

const jobs = () =>
  query<{ name: string; state: string }>(app.url, "SELECT name, state FROM pgboss.job");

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
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await app.sendTestEmail();
    // Its last attempt.
    await query(app.url, "UPDATE pgboss.job SET retry_limit = 0");
    expect((await call()).status).toBe(204);
    expect(await app.statuses()).toEqual([{ status: "failed" }]);
    expect(logged).toHaveBeenCalledOnce();
    expect(String(logged.mock.calls[0][0])).toContain("could not be delivered");
    logged.mockRestore();
  });

  it("maintains the queue as it runs", async () => {
    await setUp();
    await app.sendTestEmail();
    await call();
    await query(
      app.url,
      `UPDATE pgboss.job SET completed_on = now() - interval '8 days';
       UPDATE pgboss.queue SET maintain_on = NULL`,
    );
    await call();
    expect(await jobs()).toEqual([]);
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
    expect(await jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });

  it("is not there in worker job mode, even with the secret", async () => {
    await setUp("worker");
    await app.sendTestEmail();
    const response = await call();
    expect(response.status).toBe(404);
    expect(response.headers.get("WWW-Authenticate")).toBeNull();
    expect(await jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });

  it("stops at ten runs a minute, whatever strangers do", async () => {
    await setUp();
    for (let time = 0; time < 12; time += 1) await call("Bearer a-guess");
    const statusesSeen: number[] = [];
    for (let time = 0; time < 11; time += 1) statusesSeen.push((await call()).status);
    expect(statusesSeen).toEqual([...Array<number>(10).fill(204), 429]);
    await app.sendTestEmail();
    expect((await call()).status).toBe(429);
    expect(await jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });
});

describe("a run after a response", () => {
  // Calls what was left to be done once the response was sent.
  const respond = async () => {
    const [[task]] = vi.mocked(after).mock.calls;
    if (typeof task !== "function") throw new Error("nothing was left to do");
    await task();
  };

  it("sends what was queued, once the response is out", async () => {
    await setUp();
    await app.sendTestEmail();
    const run = vi.spyOn(getServices(), "runJobsSoon");
    runJobsAfterResponse();
    expect(after).toHaveBeenCalledOnce();
    // Nothing is started while the response is still to be sent.
    expect(run).not.toHaveBeenCalled();
    await respond();
    await sent();
  });

  it("leaves the work to the worker in worker job mode", async () => {
    await setUp("worker");
    await app.sendTestEmail();
    runJobsAfterResponse();
    await respond();
    expect(await jobs()).toEqual([{ name: "email.send", state: "created" }]);
  });
});
