// A sign-in code from the change that asks for it to the mail catcher, in both
// job modes, and what is left of it afterwards (docs/02, ADR-08).
import { queueSignInMessage, SIGN_IN_CODE } from "@travelkind/core";
import { createDatabase, createNotificationRepository } from "@travelkind/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { passTime } from "../../../../../tools/queue-time";
import { scriptedServer, type Script } from "../../../../../tools/scripted-mail-server";
import { createTestApp, TRIGGER_SECRET } from "../../../../../tools/test-app";
import { holds, query } from "../../../../../tools/test-database";
import { QUEUES } from "../../../src/jobs/queues";
import { createPgBossJobQueue } from "../../../src/adapters/jobs/pg-boss";
import { createServices, loadConfig } from "../../../src";

const PATIENCE = { timeout: 15_000, interval: 200 };
// Six digits unlike anything else the database holds.
const CODE = "904217";

const open: Array<() => Promise<unknown>> = [];
afterEach(async () => {
  for (const close of open.splice(0).reverse()) await close();
});

async function setUp(settings: Readonly<Record<string, string>> = {}) {
  const app = await createTestApp({ JOB_TRIGGER_SECRET: TRIGGER_SECRET, ...settings });
  open.push(app.drop);
  const reported: Error[] = [];
  const services = createServices(loadConfig(app.env), {
    report: (error) => reported.push(error),
  });
  open.push(services.close);
  const database = createDatabase({ url: app.url, poolSize: 2 });
  const jobs = createPgBossJobQueue({
    url: app.url,
    poolSize: 2,
    queues: QUEUES,
    reportError: console.error,
  });
  open.push(database.close, jobs.close);
  // As the sign-in adapter will ask.
  const ask = (validForSeconds: number = SIGN_IN_CODE.validSeconds) =>
    database.transaction.run((context) =>
      queueSignInMessage({ notifications: createNotificationRepository(), jobs }, context, {
        event: "account.code_requested",
        role: "volunteer",
        recipientEmail: app.recipient,
        secret: { code: CODE },
        validUntil: new Date(Date.now() + validForSeconds * 1000),
      }),
    );
  const message = async () => {
    const [row] = await query<{ status: string; error: string | null }>(
      app.url,
      "SELECT status, error FROM notification",
    );
    return row;
  };
  // A scheduler's call, which also does maintenance.
  const called = () => services.runJobsOnRequest(`Bearer ${TRIGGER_SECRET}`);
  return { app, services, reported, ask, message, called };
}

describe.each(["worker", "trigger"])("a sign-in code in %s job mode", (mode) => {
  it("reaches the person, and is saved nowhere once the job is cleared", async () => {
    const { app, services, ask, message } = await setUp({ JOBS_MODE: mode });
    const worker = mode === "worker" ? await services.startWorker() : undefined;
    if (worker) open.push(worker.stop);
    await ask();
    await services.runJobsSoon();
    await vi.waitFor(async () => expect(await app.mail.caught()).toHaveLength(1), PATIENCE);
    const [mail] = await app.mail.caught();
    expect(mail.Subject).toContain("the email that carries a sign-in code");
    expect(mail.Text).toContain(CODE);
    expect(mail.HTML).toContain(CODE);
    await vi.waitFor(async () => expect((await message()).status).toBe("sent"), PATIENCE);
    // The message's own record never holds it; the finished job does, briefly.
    const [{ kept }] = await query<{ kept: string }>(
      app.url,
      "SELECT to_jsonb(n)::text AS kept FROM notification n",
    );
    expect(kept).not.toContain(CODE);
    expect(await holds(app.url, CODE)).toBe(true);
    await worker?.stop();
    await passTime(app.url, "2 minutes");
    const sweeper = createPgBossJobQueue({
      url: app.url,
      poolSize: 1,
      queues: QUEUES,
      reportError: console.error,
    });
    open.push(sweeper.close);
    await sweeper.maintain();
    expect(await holds(app.url, CODE)).toBe(false);
  });
});

const TRIGGER = { JOBS_MODE: "trigger" };

describe("a sign-in code that can't be sent", () => {
  it("leaves nothing of a refusal that quotes it", async () => {
    const script: Script = { message: `550 refused: the message says ${CODE}` };
    const mailServer = await scriptedServer(script);
    open.push(mailServer.close);
    const { app, reported, ask, message, called } = await setUp({
      ...TRIGGER,
      SMTP_PORT: String(mailServer.port),
      SMTP_HOST: mailServer.host,
    });
    await ask();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await called();
      // The wait before the next attempt.
      await passTime(app.url, "11 seconds");
    }
    expect(await message()).toEqual({
      status: "failed",
      error: expect.stringContaining("Its answer is not kept"),
    });
    const said = reported.map((error) => `${error.message} ${error.stack} ${String(error.cause)}`);
    expect(said.join()).toContain("could not be delivered");
    expect(said.join()).not.toContain(CODE);
    // The failed job still holds it until maintenance takes it away.
    await passTime(app.url, "2 minutes");
    await called();
    expect(await holds(app.url, CODE)).toBe(false);
  });

  it("is not sent once its time has passed", async () => {
    const { app, reported, ask, message, called } = await setUp(TRIGGER);
    await ask(-1);
    await called();
    expect(await app.mail.caught()).toEqual([]);
    expect((await message()).status).toBe("failed");
    expect(reported.map((error) => error.message)).toEqual([
      expect.stringContaining("could not be delivered"),
    ]);
  });

  it("is given up when the queue dropped its job before anything ran it", async () => {
    const { app, reported, ask, message, called } = await setUp(TRIGGER);
    await ask();
    await passTime(app.url, "12 minutes");
    await query(app.url, "UPDATE notification SET created_at = now() - interval '12 minutes'");
    await called();
    expect(await app.mail.caught()).toEqual([]);
    expect((await message()).status).toBe("failed");
    expect(reported).toHaveLength(1);
    expect(await holds(app.url, CODE)).toBe(false);
  });

  it("is held back from an address that may not be emailed", async () => {
    const { app, ask, message, called } = await setUp({
      ...TRIGGER,
      EMAIL_ALLOWED_RECIPIENTS: "@team.example.test",
    });
    await ask();
    await called();
    expect(await app.mail.caught()).toEqual([]);
    expect((await message()).status).toBe("suppressed");
  });
});
