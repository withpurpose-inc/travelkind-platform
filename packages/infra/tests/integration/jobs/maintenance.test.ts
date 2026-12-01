// What the queue's maintenance does, and when. The job mode runs it (ADR-08).
// These are the ADR's checks on jobs over time.
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { passTime } from "../../../../../tools/queue-time";
import { holds, query } from "../../../../../tools/test-database";
import { QUEUES } from "../../../src/jobs/queues";
import { queueFixtures, sendCode, sendJob, soon, type QueueFixture } from "./fixture";

const fixture = queueFixtures();

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// What maintenance leaves once that long has passed.
async function maintainAfter(queue: QueueFixture, interval: string) {
  await passTime(queue.url, interval);
  await queue.jobs.maintain();
}

describe("maintenance", () => {
  // The queues a pass of either kind has gone over.
  const passedOver = (queue: QueueFixture) =>
    query(
      queue.url,
      `SELECT name FROM pgboss.queue
       WHERE maintain_on IS NOT NULL OR monitor_claim_on IS NOT NULL`,
    );

  it("is run by nobody until asked", async () => {
    const queue = await fixture();
    // Any timer the queue starts from here on runs on this clock.
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    try {
      await sendJob(queue, "one");
      await queue.jobs.drain({ "email.send": async () => {} }, soon());
      await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
    } finally {
      vi.useRealTimers();
    }
    // Time for anything that was started to reach the database.
    await wait(1000);
    expect(await passedOver(queue)).toEqual([]);
    await queue.jobs.maintain();
    expect(await passedOver(queue)).toHaveLength(Object.keys(QUEUES).length);
  });

  it("fails a running job only once it has run past its expiry", async () => {
    const queue = await fixture({ queues: QUEUES });
    let release = () => {};
    const handler = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    await sendJob(queue, "slow");
    const run = queue.jobs.drain({ "email.send": handler }, soon());
    try {
      await vi.waitFor(() => expect(handler).toHaveBeenCalled());
      // The job may run for two minutes.
      await maintainAfter(queue, "1 minute");
      expect(await queue.rows()).toMatchObject([{ state: "active" }]);
      await maintainAfter(queue, "2 minutes");
      expect(await queue.rows()).toMatchObject([{ state: "retry" }]);
    } finally {
      // Or closing the queue would wait for the job.
      release();
      await run;
    }
  });

  it("removes a finished sign-in job on a pass a minute after the last", async () => {
    const queue = await fixture({
      queues: {
        ...QUEUES,
        "email.auth": { ...QUEUES["email.auth"], attempts: 1, deleteAfterSeconds: 1 },
      },
    });
    await queue.jobs.maintain();
    await sendCode(queue);
    await queue.jobs.drain({ "email.auth": () => Promise.reject(new Error("no")) }, soon());
    expect(await queue.rows()).toMatchObject([{ state: "failed" }]);
    // Old enough to be removed.
    await wait(1500);
    // A pass too soon after the last one leaves it.
    await queue.jobs.maintain();
    expect(await queue.rows()).toHaveLength(1);
    // As if the last pass had been just over a minute ago.
    await query(queue.url, "UPDATE pgboss.queue SET maintain_on = now() - interval '61 seconds'");
    await queue.jobs.maintain();
    expect(await queue.rows()).toEqual([]);
  });
});

describe("a sign-in code, with the app's own queue settings", () => {
  // Unlike anything else the queue's tables hold.
  const TOKEN = "tk-sign-in-code";

  const sendTokenCode = (queue: QueueFixture) => sendCode(queue, TOKEN);

  it.each([
    ["succeeded", "completed", () => Promise.resolve()],
    ["failed for good", "failed", () => Promise.reject(new Error("no"))],
  ])("is gone soon after its job has %s", async (_, state, handler) => {
    const queue = await fixture({ queues: QUEUES });
    const { attempts, retryDelaySeconds } = QUEUES["email.auth"];
    await sendTokenCode(queue);
    // A run for each attempt the job has, with the wait between them over.
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      await queue.jobs.drain({ "email.auth": handler }, soon());
      await passTime(queue.url, `${retryDelaySeconds} seconds`);
    }
    await queue.jobs.maintain();
    expect(await queue.rows()).toMatchObject([{ state }]);
    expect(await holds(queue.url, TOKEN)).toBe(true);
    // Soon, whatever the settings say: two minutes on.
    await maintainAfter(queue, "2 minutes");
    expect(await holds(queue.url, TOKEN)).toBe(false);
  });

  it("is dropped when nothing has run its job while the code is of use", async () => {
    const queue = await fixture({ queues: QUEUES });
    await sendTokenCode(queue);
    await maintainAfter(queue, "9 minutes");
    expect(await holds(queue.url, TOKEN)).toBe(true);
    await maintainAfter(queue, "2 minutes");
    expect(await holds(queue.url, TOKEN)).toBe(false);
  });
});

describe("a job due in a year", () => {
  const sendForNextYear = (queue: QueueFixture) =>
    queue.transaction.run((context) =>
      queue.jobs.enqueue(
        context,
        "fee.due",
        { applicationId: "a" },
        { runAfter: new Date(Date.now() + 365 * DAY_MS) },
      ),
    );

  it("waits out the year, and runs when it is due", async () => {
    const queue = await fixture({ queues: QUEUES });
    const handler = vi.fn(async () => {});
    await sendForNextYear(queue);
    await queue.jobs.maintain();
    await maintainAfter(queue, "364 days");
    await queue.jobs.drain({ "fee.due": handler }, soon());
    expect(handler).not.toHaveBeenCalled();
    expect(await queue.rows()).toMatchObject([{ state: "created" }]);
    await maintainAfter(queue, "2 days");
    await queue.jobs.drain({ "fee.due": handler }, soon());
    expect(handler).toHaveBeenCalledOnce();
  });

  it("is dropped only when still not run 30 days after it was due", async () => {
    const queue = await fixture({ queues: QUEUES });
    await sendForNextYear(queue);
    await maintainAfter(queue, "394 days");
    expect(await queue.rows()).toHaveLength(1);
    await maintainAfter(queue, "2 days");
    expect(await queue.rows()).toEqual([]);
  });
});
