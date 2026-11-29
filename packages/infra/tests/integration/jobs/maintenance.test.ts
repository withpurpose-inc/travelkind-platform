// What the queue's maintenance removes, and how soon. The job mode runs it
// (ADR-08).
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createBoss } from "../../../src/adapters/jobs/pg-boss/boss";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { queueFixtures, soon, type QueueFixture } from "./fixture";

const fixture = queueFixtures();

async function maintain(queue: QueueFixture) {
  const boss = createBoss({ url: queue.url, poolSize: 1, reportError: console.error });
  await boss.start();
  try {
    await boss.supervise();
  } finally {
    await boss.stop();
  }
}

describe("maintenance", () => {
  it("removes a finished link job on a pass a minute after the last", async () => {
    const queue = await fixture({
      queues: {
        ...CONTRACT_QUEUES,
        "email.auth": { ...CONTRACT_QUEUES["email.auth"], attempts: 1, deleteAfterSeconds: 1 },
      },
    });
    await maintain(queue);
    await queue.transaction.run((context) =>
      queue.jobs.enqueue(context, "email.auth", { notificationId: "one", link: "l" }),
    );
    await queue.jobs.drain({ "email.auth": () => Promise.reject(new Error("no")) }, soon());
    expect(await queue.rows()).toMatchObject([{ state: "failed" }]);
    // Old enough to be removed.
    await wait(1500);
    // A pass too soon after the last one leaves it.
    await maintain(queue);
    expect(await queue.rows()).toHaveLength(1);
    // As if the last pass had been just over a minute ago.
    await query(queue.url, "UPDATE pgboss.queue SET maintain_on = now() - interval '61 seconds'");
    await maintain(queue);
    expect(await queue.rows()).toEqual([]);
  });
});
