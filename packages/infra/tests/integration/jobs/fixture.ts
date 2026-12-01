// A job queue on a database of its own, set up as a release would set it up.
import { createDatabase } from "@travelkind/db";
import type { QueueName, Transaction } from "@travelkind/core";
import { getRollbackPlans } from "pg-boss";
import { afterEach } from "vitest";
import { createTestDatabase, query } from "../../../../../tools/test-database";
import { createPgBossJobQueue } from "../../../src/adapters/jobs/pg-boss";
import { SCHEMA } from "../../../src/adapters/jobs/pg-boss/boss";
import { setUpJobQueues } from "../../../src/adapters/jobs/pg-boss/setup";
import type { ManagedJobQueue } from "../../../src/jobs/managed-queue";
import type { QueueSettings } from "../../../src/jobs/queue-settings";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";

// The shortest pg-boss allows.
const POLLING_SECONDS = 0.5;

export type QueueFixture = Readonly<{
  url: string;
  transaction: Transaction;
  jobs: ManagedJobQueue;
  // What the queue reported from the background.
  errors: Error[];
  // The jobs saved in the queue's own tables, oldest first.
  rows: () => Promise<JobRow[]>;
  close: () => Promise<void>;
}>;

type JobRow = Readonly<{
  name: string;
  state: string;
  retry_count: number;
  started: boolean;
  message: string | null;
}>;

// With setUp false the database is left empty, as before a first release. With
// quickPolling false its workers look for jobs as often as the app's will.
export async function createQueueFixture({
  queues = CONTRACT_QUEUES,
  setUp = true,
  poolSize = 3,
  quickPolling = true,
}: {
  queues?: QueueSettings;
  setUp?: boolean;
  poolSize?: number;
  quickPolling?: boolean;
} = {}): Promise<QueueFixture> {
  const server = await createTestDatabase();
  if (setUp) {
    await setUpJobQueues(server.url, queues).catch(async (error: Error) => {
      await server.drop();
      throw error;
    });
  }
  const database = createDatabase({ url: server.url, poolSize: 3 });
  const errors: Error[] = [];
  const jobs = createPgBossJobQueue({
    url: server.url,
    poolSize,
    queues,
    ...(quickPolling && { pollingSeconds: POLLING_SECONDS }),
    reportError: (error) => errors.push(error),
  });
  return {
    url: server.url,
    transaction: database.transaction,
    jobs,
    errors,
    rows: () =>
      query<JobRow>(
        server.url,
        `SELECT name, state, retry_count, started_on IS NOT NULL AS started,
                output->>'message' AS message
         FROM pgboss.job ORDER BY created_on, name`,
      ),
    close: async () => {
      await jobs.close();
      await database.close();
      await server.drop();
    },
  };
}

// Fixtures that are put away after the test that made them.
export function queueFixtures() {
  const open: QueueFixture[] = [];
  afterEach(async () => {
    for (const fixture of open.splice(0)) await fixture.close();
  });
  return async (options?: Parameters<typeof createQueueFixture>[0]) => {
    const fixture = await createQueueFixture(options);
    open.push(fixture);
    return fixture;
  };
}

export const sendJob = (fixture: QueueFixture, notificationId: string) =>
  fixture.transaction.run((context) =>
    fixture.jobs.enqueue(context, "email.send", { notificationId }),
  );

// A job holding a sign-in code, of use for as long as the test lasts.
export const signInJob = (notificationId: string, code = "481516") => ({
  notificationId,
  secret: { code },
  validUntil: new Date(Date.now() + 600_000).toISOString(),
});

export const sendCode = (fixture: QueueFixture, code?: string) =>
  fixture.transaction.run((context) =>
    fixture.jobs.enqueue(context, "email.auth", signInJob("auth", code)),
  );

// The version of the installed pg-boss schema.
export async function schemaVersion(url: string) {
  const [row] = await query<{ version: number }>(url, `SELECT version FROM ${SCHEMA}.version`);
  return row.version;
}

// Takes the installed schema one version back, as an older pg-boss left it.
export const rollBack = async (url: string) =>
  query(url, getRollbackPlans(SCHEMA, await schemaVersion(url)));

// As if no release had ever set the queue up.
export const removeQueue = (fixture: QueueFixture, name: QueueName) =>
  query(fixture.url, `SELECT pgboss.delete_queue('${name}')`);

// Time enough for the jobs of any of these tests.
export const soon = () => new Date(Date.now() + 10_000);
