// The built worker against a real database and the mail catcher: `worker` job
// mode from end to end (docs/07, M0).
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { passTime } from "../../../../tools/queue-time";
import { HELD, scriptedServer } from "../../../../tools/scripted-mail-server";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { createTestDatabase, query } from "../../../../tools/test-database";

const worker = path.resolve(import.meta.dirname, "../..");
const PATIENCE = { timeout: 15_000, interval: 100 };

let app: Awaited<ReturnType<typeof createTestApp>>;
const running: ChildProcess[] = [];
const closing: Array<() => Promise<void>> = [];

beforeEach(async () => {
  app = await createTestApp();
});
afterEach(async () => {
  for (const child of running.splice(0)) child.kill("SIGKILL");
  for (const close of closing.splice(0)) await close();
  await app.drop();
});

// Starts the worker, noting what it prints.
function launch(settings: Readonly<Record<string, string>> = {}) {
  const child = spawn(process.execPath, ["dist/main.js"], {
    cwd: worker,
    env: { PATH: process.env.PATH, ...app.env, ...settings },
  });
  running.push(child);
  const printed = { out: "", errors: "" };
  child.stdout.on("data", (data) => (printed.out += data));
  child.stderr.on("data", (data) => (printed.errors += data));
  const ended = once(child, "exit").then(([code]) => code as number | null);
  return { child, printed, ended };
}

async function startWorker(settings: Readonly<Record<string, string>> = {}) {
  const started = launch(settings);
  await vi.waitFor(
    () => expect(started.printed.out, started.printed.errors).toContain("is running"),
    PATIENCE,
  );
  return started;
}

const sentTo = () =>
  vi.waitFor(async () => {
    const [mail, ...more] = await app.mail.caught();
    expect(more).toEqual([]);
    expect(mail).toBeDefined();
    return mail;
  }, PATIENCE);

// Connections to the app's database other than the one asking.
const connections = async () => {
  const open = await query(
    app.url,
    `SELECT pid FROM pg_stat_activity
     WHERE datname = current_database() AND pid <> pg_backend_pid()`,
  );
  return open.length;
};

describe("the worker", () => {
  it("sends a test email queued while it runs", async () => {
    await startWorker();
    await app.sendTestEmail();
    expect((await sentTo()).Subject).toContain("system.test_email");
    await vi.waitFor(async () => {
      expect(await app.statuses()).toEqual([{ status: "sent" }]);
    }, PATIENCE);
  });

  it("sends what was queued while it was not running", async () => {
    await app.sendTestEmail();
    expect(await app.mail.caught()).toEqual([]);
    await startWorker();
    await sentTo();
  });

  it.each(["SIGTERM", "SIGINT"] as const)("stops cleanly on %s", async (signal) => {
    const { child, printed, ended } = await startWorker();
    // A job done first: both the queue and the app have then connected.
    await app.sendTestEmail();
    await vi.waitFor(async () => {
      expect(await app.statuses()).toEqual([{ status: "sent" }]);
    }, PATIENCE);
    expect(await connections()).toBeGreaterThan(0);
    const asked = Date.now();
    child.kill(signal);
    await expect(ended).resolves.toBe(0);
    // With nothing in progress, well within a host's time to stop.
    expect(Date.now() - asked).toBeLessThan(5000);
    expect(printed.out).toContain(`Received ${signal}`);
    expect(printed.out).toContain("has stopped");
    expect(printed.errors).toBe("");
    await vi.waitFor(async () => expect(await connections()).toBe(0), PATIENCE);
  });

  it("finishes the job in progress before it stops", async () => {
    const server = await scriptedServer({ message: HELD });
    closing.push(server.close);
    const { child, ended } = await startWorker({ SMTP_PORT: String(server.port) });
    await app.sendTestEmail();
    await vi.waitFor(() => expect(server.holding()).toBe(1), PATIENCE);
    child.kill("SIGTERM");
    await wait(1500);
    expect(child.exitCode).toBeNull();
    server.release();
    await expect(ended).resolves.toBe(0);
    expect(await app.statuses()).toEqual([{ status: "sent" }]);
  });

  it.each([
    ["SIGTERM", "SIGTERM"],
    ["SIGTERM", "SIGINT"],
  ] as const)("stops at once on a second signal: %s, then %s", async (first, second) => {
    const server = await scriptedServer({ message: HELD });
    closing.push(server.close);
    const { child, printed, ended } = await startWorker({ SMTP_PORT: String(server.port) });
    await app.sendTestEmail();
    await vi.waitFor(() => expect(server.holding()).toBe(1), PATIENCE);
    child.kill(first);
    await vi.waitFor(() => expect(printed.out).toContain(`Received ${first}`), PATIENCE);
    child.kill(second);
    // Ended by the signal, with the job still held.
    await expect(ended).resolves.toBeNull();
    expect(child.signalCode).toBe(second);
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
  });

  it("sends what a killed worker left half done", async () => {
    const server = await scriptedServer({ message: HELD });
    closing.push(server.close);
    const killed = await startWorker({ SMTP_PORT: String(server.port) });
    await app.sendTestEmail();
    await vi.waitFor(() => expect(server.holding()).toBe(1), PATIENCE);
    killed.child.kill("SIGKILL");
    await killed.ended;
    // Longer than the job may run.
    await passTime(app.url, "10 minutes");
    await startWorker();
    // Its maintenance fails the job, which then waits to be tried again.
    await vi.waitFor(async () => {
      expect(await app.jobs()).toMatchObject([{ state: "retry" }]);
    }, PATIENCE);
    // Longer than that wait.
    await passTime(app.url, "10 minutes");
    await sentTo();
    await vi.waitFor(async () => {
      expect(await app.statuses()).toEqual([{ status: "sent" }]);
    }, PATIENCE);
  });

  it("keeps the queue in order", async () => {
    const first = await startWorker();
    await app.sendTestEmail();
    await sentTo();
    first.child.kill("SIGTERM");
    await first.ended;
    // Longer than a finished job is kept, with nothing looking.
    await passTime(app.url, "8 days");
    await startWorker();
    await vi.waitFor(async () => {
      expect(await app.jobs()).toEqual([]);
    }, PATIENCE);
  });

  it("does not run in trigger job mode", async () => {
    const { printed, ended } = launch({
      JOBS_MODE: "trigger",
      JOB_TRIGGER_SECRET: TRIGGER_SECRET,
    });
    await expect(ended).resolves.toBe(1);
    expect(printed.errors).toContain("JOBS_MODE: the worker runs only in worker mode");
  });

  it("stops, saying why, when no release has set up the queues", async () => {
    const bare = await createTestDatabase();
    closing.push(bare.drop);
    const { printed, ended } = launch({ DATABASE_URL: bare.url });
    await expect(ended).resolves.toBe(1);
    expect(printed.errors).toContain("pg-boss is not installed");
  });
});

describe("the test email command", () => {
  it("sends it itself in trigger job mode", async () => {
    await app.sendTestEmail({ mode: "worker" });
    expect(await app.mail.caught()).toEqual([]);
    await expect(app.sendTestEmail({ mode: "trigger" })).resolves.toMatchObject({
      stdout: expect.stringContaining("queued"),
    });
    await vi.waitFor(async () => expect(await app.mail.caught()).toHaveLength(2), PATIENCE);
  });

  it.each([
    ["no address", [], "Give one address"],
    ["two addresses", ["a@example.test", "b@example.test"], "Give one address"],
    ["a list as one address", ["a@example.test,b@example.test"], "single email address"],
    ["an address that may not be emailed", ["a@elsewhere.test"], "not on the list"],
  ])("fails, saving nothing, with %s", async (_, to, reason) => {
    await expect(app.sendTestEmail({ to })).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining(reason),
    });
    expect(await app.statuses()).toEqual([]);
  });
});
