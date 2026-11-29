// The release step for the job queue: installs or upgrades the pg-boss schema,
// then creates each queue and applies its settings (ADR-08, ADR-09).
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { setTimeout as pause } from "node:timers/promises";
import { promisify } from "node:util";
import type { QueueName } from "@travelkind/core";
import limits from "@travelkind/db/connection-limits";
import { Client } from "pg";
import type { QueueSettings } from "../../../jobs/queue-settings";
import { createBoss, SCHEMA } from "./boss";

const LOCK_NAME = "travelkind job queues";
const LOCK_RETRY_MS = 500;

// Only one setup runs at a time. It asks again and again rather than waiting in
// the database: a waiting statement would block an index that an upgrade builds
// without locking the table, and the two releases would deadlock. The lock is
// released when the connection closes, so the address must not go through a
// transaction-mode pooler, which would keep it held.
async function waitForTurn(client: Client) {
  const attempt = () =>
    client.query<{ taken: boolean }>("SELECT pg_try_advisory_lock(hashtext($1)) AS taken", [
      LOCK_NAME,
    ]);
  while (!(await attempt()).rows[0].taken) await pause(LOCK_RETRY_MS);
}

// pg-boss's own command, which finishes every upgrade step before it returns.
async function migrateSchema(url: string) {
  const command = createRequire(import.meta.url).resolve("pg-boss/dist/cli.js");
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [command, "migrate", "--schema", SCHEMA],
    // The address goes in the environment, where other users can't read it.
    { env: { ...process.env, PGBOSS_DATABASE_URL: url } },
  );
  process.stdout.write(stdout);
}

async function applyQueues(url: string, queues: QueueSettings) {
  const boss = createBoss({ url, poolSize: 1, reportError: (error) => console.error(error) });
  try {
    // Fails on a schema of a newer pg-boss, which the command leaves as it is.
    await boss.start();
    const names = Object.keys(queues) as QueueName[];
    // All of them exist before any names another as its dead letter queue.
    for (const name of names) await boss.createQueue(name);
    for (const name of names) {
      const settings = queues[name];
      await boss.updateQueue(name, {
        retryLimit: settings.attempts - 1,
        retryDelay: settings.retryDelaySeconds,
        retryBackoff: settings.backoff,
        expireInSeconds: settings.expireAfterSeconds,
        retentionSeconds: settings.retainSeconds,
        deleteAfterSeconds: settings.deleteAfterSeconds,
        // Null removes one that is no longer set.
        deadLetter: settings.deadLetter ?? null,
      });
    }
  } finally {
    await boss.stop();
  }
}

// Safe to run again, and by two releases at once.
export async function setUpJobQueues(url: string, queues: QueueSettings) {
  const client = new Client({ ...limits, connectionString: url });
  await client.connect();
  try {
    await waitForTurn(client);
    await migrateSchema(url);
    await applyQueues(url, queues);
  } finally {
    await client.end();
  }
}
