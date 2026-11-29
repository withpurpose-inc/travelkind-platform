// Queues the release step has not set up, and ones it sets up while the app is
// already connected. One connection is the fewest the app may be given.
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { setUpJobQueues } from "../../../src/adapters/jobs/pg-boss/setup";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { queueFixtures, removeQueue, sendJob, soon } from "./fixture";

const fixture = queueFixtures();

const ignore = async () => {};

describe("a queue that was never set up", () => {
  it("fails a run, saying which", async () => {
    const queue = await fixture({ poolSize: 1 });
    await removeQueue(queue, "email.auth");
    const run = queue.jobs.drain({ "email.auth": ignore }, soon());
    await expect(run).rejects.toThrow("Queue email.auth does not exist");
  });

  it("stops workers from starting on any queue", async () => {
    const queue = await fixture();
    await removeQueue(queue, "email.auth");
    const handler = vi.fn(ignore);
    const start = queue.jobs.work({ "email.send": handler, "email.auth": ignore });
    await expect(start).rejects.toThrow("Queue email.auth does not exist");
    await sendJob(queue, "one");
    // Longer than a worker takes to look.
    await wait(1500);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("a queue set up after the app connected", () => {
  it("is served, even with a single connection", async () => {
    const queue = await fixture({ poolSize: 1 });
    await removeQueue(queue, "email.auth");
    await queue.jobs.drain({}, soon());
    await setUpJobQueues(queue.url, CONTRACT_QUEUES);
    await expect(queue.jobs.drain({ "email.auth": ignore }, soon())).resolves.toBeUndefined();
  });
});
