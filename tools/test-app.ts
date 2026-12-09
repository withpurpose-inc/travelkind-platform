// A database ready for the app, and the settings to run an app against it and the
// mail catcher, for end-to-end tests of the job modes.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";
import { exampleEnv } from "./example-env";
import { LOCAL_STORAGE_SETTINGS } from "./local-storage";
import { CATCHER, mailMatching } from "./mail-catcher";
import { createTestDatabase, migrate, query, type TestDatabase } from "./test-database";

const root = path.resolve(import.meta.dirname, "..");
const infra = path.join(root, "packages/infra");

const runCommand = promisify(execFile);

export const TRIGGER_SECRET = "a-secret-of-thirty-two-characters";

type Settings = Readonly<Record<string, string>>;

export async function createTestApp(settings: Settings = {}) {
  const database = await createTestDatabase();
  try {
    return await prepare(database, settings);
  } catch (error) {
    // The caller was given nothing to drop it with.
    await database.drop();
    throw error;
  }
}

async function prepare(database: TestDatabase, settings: Settings) {
  const env = {
    ...exampleEnv(),
    DATABASE_URL: database.url,
    SMTP_HOST: CATCHER.host,
    SMTP_PORT: String(CATCHER.port),
    // Buckets of the tests' own, which no developer's uploads are in.
    ...LOCAL_STORAGE_SETTINGS,
    ...settings,
  };
  const run = (file: string, args: string[] = [], overrides: Settings = {}) =>
    runCommand(process.execPath, [file, ...args], {
      // NODE_ENV is named because the web app's types ask every environment for it.
      env: { PATH: process.env.PATH, NODE_ENV: "test", ...env, ...overrides },
    });
  // The release step, as a deployment runs it. The commands are built before the
  // tests start (integration-build.mjs).
  await migrate(database.url);
  await run(path.join(infra, "dist/setup-jobs.js"));
  await run(path.join(infra, "dist/publish-content.js"));
  // An address no other test sends to, and its mail.
  const recipient = `tk-test-${randomBytes(6).toString("hex")}@example.test`;
  const mail = mailMatching(`to:"${recipient}"`);
  return {
    env,
    url: database.url,
    recipient,
    mail,
    // Where each saved notification stands.
    statuses: () => query<{ status: string }>(database.url, "SELECT status FROM notification"),
    // The jobs the queue holds, and where each stands.
    jobs: () =>
      query<{ name: string; state: string }>(database.url, "SELECT name, state FROM pgboss.job"),
    // Queues a test email with the operator's command. In worker job mode it is
    // only queued; in trigger mode the command also sends it.
    sendTestEmail: ({ to = [recipient], mode = "worker" } = {}) =>
      run(path.join(infra, "dist/send-test-email.js"), to, {
        JOBS_MODE: mode,
        JOB_TRIGGER_SECRET: TRIGGER_SECRET,
      }),
    // Runs the seed command.
    seed: (overrides: Settings = {}) => run(path.join(infra, "dist/seed.js"), [], overrides),
    drop: async () => {
      try {
        await mail.remove();
      } finally {
        await database.drop();
      }
    },
  };
}
