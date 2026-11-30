// The wired services: what an app is given (docs/02 §2).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ABSENT_DATABASE } from "../../../../tools/failing-database";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { otherConnections, query } from "../../../../tools/test-database";
import { createServices, loadConfig, type Services } from "../../src";

const PATIENCE = { timeout: 10_000, interval: 100 };

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services | undefined;
const report = vi.fn<(error: Error) => void>();

beforeEach(async () => {
  report.mockClear();
  app = await createTestApp();
});
afterEach(async () => {
  try {
    await services?.close();
  } finally {
    await app.drop();
  }
});

const start = (settings: Readonly<Record<string, string>> = {}) =>
  (services = createServices(loadConfig({ ...app.env, ...settings }), { report }));

const TRIGGER = { JOBS_MODE: "trigger", JOB_TRIGGER_SECRET: TRIGGER_SECRET };

describe("the services in worker job mode", () => {
  it("run a worker that sends what is queued", async () => {
    const open = start();
    const worker = await open.startWorker();
    await open.queueTestEmail(app.recipient);
    await vi.waitFor(async () => {
      expect(await app.statuses()).toEqual([{ status: "sent" }]);
    }, PATIENCE);
    await worker.stop();
    expect(report).not.toHaveBeenCalled();
  });

  it("have no trigger, and run nothing after a change", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    await expect(open.runJobsOnRequest(`Bearer ${TRIGGER_SECRET}`)).resolves.toBe("absent");
    await open.runJobsSoon();
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
  });

  it("queue a test email to any address when the email provider is the fake", async () => {
    // Nothing is really sent, so there is no list to hold an address back.
    const open = start({ EMAIL_PROVIDER: "fake" });
    await open.queueTestEmail("someone@elsewhere.test");
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
  });
});

describe("the services in trigger job mode", () => {
  it("refuse to start a worker", async () => {
    await expect(start(TRIGGER).startWorker()).rejects.toThrow("only in worker mode");
  });

  it("report a message that could not be delivered", async () => {
    // Nothing listens on port 1.
    const open = start({ ...TRIGGER, SMTP_PORT: "1" });
    await open.queueTestEmail(app.recipient);
    // Its last attempt.
    await query(app.url, "UPDATE pgboss.job SET retry_limit = 0");
    await open.runJobsSoon();
    expect(await app.statuses()).toEqual([{ status: "failed" }]);
    expect(report).toHaveBeenCalledOnce();
  });

  it("send what is queued when asked after a change", async () => {
    const open = start(TRIGGER);
    await open.queueTestEmail(app.recipient);
    await open.runJobsSoon();
    expect(await app.statuses()).toEqual([{ status: "sent" }]);
  });
});

describe("the health checks", () => {
  it("find the app up, and a message that has waited", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    await expect(open.health.isUp()).resolves.toBe(true);
    await expect(open.health.isDelivering()).resolves.toBe(true);
    await query(app.url, "UPDATE notification SET created_at = now() - interval '1 day'");
    await expect(open.health.isDelivering()).resolves.toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it("report why the database can't be asked", async () => {
    const open = start({ DATABASE_URL: ABSENT_DATABASE });
    await expect(open.health.isUp()).resolves.toBe(false);
    expect(report.mock.calls[0][0]).toMatchObject({ cause: { code: "ECONNREFUSED" } });
  });
});

describe("a connection the database drops", () => {
  it("is reported, whichever of the app's pools held it", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    await open.health.isUp();
    await query(
      app.url,
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE datname = current_database() AND pid <> pg_backend_pid()
         AND application_name NOT LIKE 'pgboss%'`,
    );
    await vi.waitFor(() => expect(report).toHaveBeenCalledTimes(2), PATIENCE);
    for (const [error] of report.mock.calls) {
      expect(error.message).toBe("Database connection lost");
      expect(String(error.cause)).toMatch(/terminat/i);
    }
  });
});

describe("closing the services", () => {
  it("disconnects, and may be asked twice", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    // The health checks have a connection of their own.
    await open.health.isUp();
    await Promise.all([open.close(), open.close()]);
    await expect(open.queueTestEmail(app.recipient)).rejects.toThrow("calling end on the pool");
    await vi.waitFor(async () => {
      expect(await otherConnections(app.url)).toEqual([]);
    }, PATIENCE);
  });
});
