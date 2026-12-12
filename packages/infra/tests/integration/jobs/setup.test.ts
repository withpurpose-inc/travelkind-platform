// The release step: what it creates, that it can be repeated, and that two
// releases may run it at once.
import { setTimeout as wait } from "node:timers/promises";
import { Client } from "pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../../tools/test-database";
import { setUpJobQueues } from "../../../src/adapters/jobs/pg-boss/setup";
import { QUEUES } from "../../../src/jobs/queues";
import { rollBack, schemaVersion } from "./fixture";

let server: TestDatabase;
beforeEach(async () => {
  server = await createTestDatabase();
});
afterEach(() => server.drop());

const settings = () =>
  query<Record<string, string | number | boolean | null>>(
    server.url,
    `SELECT name, policy, retry_limit, retry_delay, retry_backoff, expire_seconds,
            retention_seconds, deletion_seconds, dead_letter
     FROM pgboss.queue ORDER BY name`,
  );

// A row of the queue table, in the order of the query above.
const queue = (
  name: string,
  [retries, delay, backoff]: [number, number, boolean],
  [expire, retain, remove]: [number, number, number],
  deadLetter: string | null = null,
) => ({
  name,
  policy: "standard",
  retry_limit: retries,
  retry_delay: delay,
  retry_backoff: backoff,
  expire_seconds: expire,
  retention_seconds: retain,
  deletion_seconds: remove,
  dead_letter: deadLetter,
});

// ADR-08: 5 attempts is 4 retries. 30 days is 2592000 seconds, 7 days 604800.
const LASTING: [number, number, number] = [120, 2592000, 604800];
const EXPECTED = [
  queue("email.auth", [2, 10, false], [60, 600, 60]),
  queue("email.failed", [4, 60, true], LASTING),
  queue("email.send", [4, 60, true], LASTING, "email.failed"),
  queue("fee.due", [4, 60, true], LASTING, "fee.due.failed"),
  queue("fee.due.failed", [4, 60, true], LASTING),
  queue("media.unpublish", [4, 60, true], LASTING, "media.unpublish.failed"),
  queue("media.unpublish.failed", [4, 60, true], LASTING),
];

describe("setting up the job queues", () => {
  it("creates every queue with its settings", async () => {
    await setUpJobQueues(server.url, QUEUES);
    expect(await settings()).toEqual(EXPECTED);
  });

  it("can be run again, changing what has changed", async () => {
    await setUpJobQueues(server.url, QUEUES);
    await setUpJobQueues(server.url, QUEUES);
    expect(await settings()).toEqual(EXPECTED);
    await setUpJobQueues(server.url, {
      ...QUEUES,
      "email.send": {
        attempts: 2,
        retryDelaySeconds: 5,
        backoff: false,
        expireAfterSeconds: 30,
        retainSeconds: 100,
        deleteAfterSeconds: 200,
      },
    });
    const changed = queue("email.send", [1, 5, false], [30, 100, 200]);
    expect(await settings()).toEqual(
      EXPECTED.map((row) => (row.name === changed.name ? changed : row)),
    );
  });

  it("is safe when two releases start at once on an empty database", async () => {
    const both = [setUpJobQueues(server.url, QUEUES), setUpJobQueues(server.url, QUEUES)];
    await expect(Promise.all(both)).resolves.toBeDefined();
    expect(await settings()).toEqual(EXPECTED);
  });

  it("waits while another release holds its turn", async () => {
    const other = new Client({ connectionString: server.url });
    await other.connect();
    await other.query("SELECT pg_advisory_lock(hashtext('travelkind job queues'))");
    let finished = false;
    const run = setUpJobQueues(server.url, QUEUES).then(() => (finished = true));
    try {
      await wait(2000);
      expect(finished).toBe(false);
    } finally {
      await other.end();
      await run;
    }
    expect(await settings()).toEqual(EXPECTED);
  });

  describe("on an installation of an earlier pg-boss", () => {
    // Takes the installed schema back by some versions.
    async function installEarlier(versions: number) {
      await setUpJobQueues(server.url, QUEUES);
      const latest = await schemaVersion(server.url);
      for (let back = 0; back < versions; back += 1) await rollBack(server.url);
      expect(await schemaVersion(server.url)).toBe(latest - versions);
      return latest;
    }

    it("upgrades it", async () => {
      const latest = await installEarlier(8);
      await setUpJobQueues(server.url, QUEUES);
      expect(await schemaVersion(server.url)).toBe(latest);
      expect(await settings()).toEqual(EXPECTED);
    });

    it("upgrades it once when two releases start at once", async () => {
      const latest = await installEarlier(8);
      await Promise.all([setUpJobQueues(server.url, QUEUES), setUpJobQueues(server.url, QUEUES)]);
      expect(await schemaVersion(server.url)).toBe(latest);
    });
  });

  it("refuses an installation newer than it knows, and disconnects", async () => {
    await setUpJobQueues(server.url, QUEUES);
    await query(server.url, "UPDATE pgboss.version SET version = version + 1");
    await expect(setUpJobQueues(server.url, QUEUES)).rejects.toThrow(/requires migrations/);
    // The server ends its side of a closed connection a moment after.
    await vi.waitFor(async () => {
      const open = await query(
        server.url,
        `SELECT application_name FROM pg_stat_activity
         WHERE datname = current_database() AND pid <> pg_backend_pid()`,
      );
      expect(open).toEqual([]);
    });
  });

  it("says why the schema could not be installed", async () => {
    // Something else already holds a name pg-boss needs.
    await query(server.url, "CREATE SCHEMA pgboss; CREATE TYPE pgboss.job_state AS ENUM ('x')");
    await expect(setUpJobQueues(server.url, QUEUES)).rejects.toThrow(/job_state.*already exists/s);
  });

  it("fails when the database can't be reached", async () => {
    const missing = new URL(server.url);
    missing.pathname = "/tk_test_missing";
    await expect(setUpJobQueues(missing.toString(), QUEUES)).rejects.toThrow(/does not exist/);
  });
});
