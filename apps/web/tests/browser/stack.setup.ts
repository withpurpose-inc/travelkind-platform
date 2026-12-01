// Starts the app from its image for the browser tests, and tells them where it
// is. Needs Docker.
import { expect } from "@playwright/test";
import { errorIngest } from "../../../../tools/error-ingest";
import { composeStack } from "../../../../tools/stack";

const PATIENCE = { timeout: 60_000 };

// A port of this machine that nothing is using, for a stand-in that a test starts.
async function freePort() {
  const probe = await errorIngest();
  await probe.close();
  return new URL(probe.dsn).port;
}

const answers = (address: string) =>
  expect(async () => expect((await fetch(`${address}/api/health`)).status).toBe(200)).toPass(
    PATIENCE,
  );

export default async function startApp() {
  const stack = composeStack();
  try {
    await stack.up();
    const port = await freePort();
    // A second web server, told to report errors to a stand-in on this machine,
    // where the browser can reach it.
    const reporting = await stack.start("web", 3000, {
      SENTRY_DSN: `http://key@127.0.0.1:${port}/1`,
    });
    process.env.E2E_BASE_URL = `http://${await stack.address("web", 3000)}`;
    process.env.E2E_REPORTING_URL = `http://${reporting.address}`;
    process.env.E2E_INGEST_PORT = port;
    // The stack's own mail catcher, as tools/mail-catcher.ts is told of it.
    const mail = new URL(`http://${await stack.address("mailpit", 8025)}`);
    process.env.MAILPIT_HOST = mail.hostname;
    process.env.MAILPIT_WEB_PORT = mail.port;
    // The stack's database, as the account that owns its tables: for a test to
    // give a role that no page gives.
    const database = await stack.address("postgres", 5432);
    process.env.E2E_DATABASE_URL = `postgresql://travelkind:travelkind@${database}/travelkind`;
    await answers(process.env.E2E_REPORTING_URL);
  } catch (error) {
    await stack.down();
    throw error;
  }
  return async () => {
    await stack.down();
  };
}
