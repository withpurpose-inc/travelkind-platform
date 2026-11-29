// How jobs reach PostgreSQL: on the caller's transaction, and only into an
// installation the release step made.
import { sessionOf } from "@travelkind/db/transaction";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { setUpJobQueues } from "../../../src/adapters/jobs/pg-boss/setup";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { queueFixtures, removeQueue, rollBack, schemaVersion, sendJob } from "./fixture";

const fixture = queueFixtures();

describe("saving a job", () => {
  it("writes it on the caller's transaction, so undoing that leaves none", async () => {
    const queue = await fixture();
    const count = sql`SELECT count(*)::int AS jobs FROM pgboss.job`;
    const undone = queue.transaction.run(async (context) => {
      await queue.jobs.enqueue(context, "email.send", { notificationId: "one" });
      const inside = await sessionOf(context).execute(count);
      expect(inside.rows).toEqual([{ jobs: 1 }]);
      // Another connection can't see it yet.
      expect(await queue.rows()).toEqual([]);
      throw new Error("undo");
    });
    await expect(undone).rejects.toThrow("undo");
    expect(await queue.rows()).toEqual([]);
  });

  it("saves it for the time asked", async () => {
    const queue = await fixture();
    const runAfter = new Date("2040-01-02T03:04:05.000Z");
    await queue.transaction.run((context) =>
      queue.jobs.enqueue(context, "fee.due", { applicationId: "a" }, { runAfter }),
    );
    const saved = await query(queue.url, "SELECT name, data, start_after FROM pgboss.job");
    expect(saved).toEqual([
      { name: "fee.due", data: { applicationId: "a" }, start_after: runAfter },
    ]);
  });

  it("fails the change too when the job can't be saved", async () => {
    // A release that never set up this queue.
    const queue = await fixture();
    await removeQueue(queue, "email.auth");
    await query(queue.url, "CREATE TABLE change (made boolean)");
    const change = queue.transaction.run(async (context) => {
      await sessionOf(context).execute(sql`INSERT INTO change VALUES (true)`);
      await queue.jobs.enqueue(context, "email.auth", { notificationId: "one", link: "l" });
    });
    await expect(change).rejects.toThrow(/Queue email.auth does not exist/);
    expect(await query(queue.url, "SELECT * FROM change")).toEqual([]);
  });

  it("never installs the schema itself, and connects once a release has", async () => {
    const queue = await fixture({ setUp: false });
    await expect(sendJob(queue, "early")).rejects.toThrow(/not installed/);
    const schemas = await query(
      queue.url,
      "SELECT nspname FROM pg_namespace WHERE nspname = 'pgboss'",
    );
    expect(schemas).toEqual([]);
    await setUpJobQueues(queue.url, CONTRACT_QUEUES);
    await sendJob(queue, "later");
    expect(await queue.rows()).toHaveLength(1);
  });

  it("never upgrades the schema itself", async () => {
    const queue = await fixture();
    const latest = await schemaVersion(queue.url);
    await rollBack(queue.url);
    await expect(sendJob(queue, "one")).rejects.toThrow(/requires migrations/);
    expect(await schemaVersion(queue.url)).toBe(latest - 1);
  });
});
