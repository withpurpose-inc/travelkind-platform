// The app's sign-in use cases wired as the app is: the real auth adapter, a
// released database, the job queue and a worker that sends to the mail catcher.
import { type AccountDependencies, type Cookie, type SentCookies } from "@travelkind/core";
import {
  createAuditLog,
  createAuthIdentityRepository,
  createDatabase,
  createNotificationRepository,
  createRateLimiter,
  createUserRepository,
} from "@travelkind/db";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, vi } from "vitest";
import { mailMatching } from "../../../../tools/mail-catcher";
import { createTestApp } from "../../../../tools/test-app";
import { query } from "../../../../tools/test-database";
import { createPgBossJobQueue } from "../../src/adapters/jobs/pg-boss";
import { createServices, loadConfig } from "../../src";

const PATIENCE = { timeout: 15_000, interval: 200 };
const CODE = /\b\d{6}\b/;

// The cookies a browser would send after being given these, over what it had.
export function browser(given: ReadonlyArray<Cookie>, had: SentCookies = {}): SentCookies {
  const kept = new Map(Object.entries(had));
  for (const { name, value, maxAgeSeconds } of given) {
    if (maxAgeSeconds === 0) kept.delete(name);
    else kept.set(name, value);
  }
  return Object.fromEntries(kept);
}

export function accountApp() {
  let started: Awaited<ReturnType<typeof start>>;
  const open: Array<() => Promise<void>> = [];

  async function start() {
    const app = await createTestApp();
    open.push(app.drop);
    const report = (error: Error) => console.error(error);
    const services = createServices(loadConfig(app.env), { report });
    open.push(services.close);
    const database = createDatabase({ url: app.url, poolSize: 3 });
    const jobs = createPgBossJobQueue({ url: app.url, poolSize: 2, reportError: report });
    open.push(database.close, jobs.close);
    const worker = await services.startWorker();
    open.push(worker.stop);
    const { transaction } = database;
    const dependencies: AccountDependencies = {
      auth: services.auth,
      transaction,
      users: createUserRepository(),
      identities: createAuthIdentityRepository(),
      limiter: createRateLimiter(transaction),
      notifications: createNotificationRepository(),
      jobs,
      audit: createAuditLog(),
      // The worker is running, so nothing needs telling.
      onMessageQueued: () => {},
      now: () => new Date(),
    };
    return { app, dependencies };
  }

  beforeEach(async () => {
    started = await start();
  });
  const addresses: string[] = [];
  afterEach(async () => {
    for (const address of addresses.splice(0)) await mailMatching(`to:"${address}"`).remove();
    for (const close of open.splice(0).reverse()) await close();
  });

  const read = new Set<string>();

  return {
    dependencies: () => started.dependencies,
    rows: <Row extends object>(sql: string) => query<Row>(started.app.url, sql),
    // An address no other test sends to.
    address() {
      const address = `tk-account-${randomBytes(6).toString("hex")}@example.test`;
      addresses.push(address);
      return address;
    },
    // The code in the next message to arrive for the address.
    nextCode: (address: string) =>
      vi.waitFor(async () => {
        const caught = await mailMatching(`to:"${address}"`).caught();
        const mail = caught.find(({ MessageID }) => !read.has(MessageID));
        const code = mail && CODE.exec(mail.Text)?.[0];
        if (!mail || !code) throw new Error("No new code has arrived");
        read.add(mail.MessageID);
        return code;
      }, PATIENCE),
  };
}
