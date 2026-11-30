// `worker` job mode: jobs are handled and the queue maintained until stopped.
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { runWorker } from "../../src/jobs/worker-run";
import { watchedQueue } from "./managed-queue";

// Long enough to look between two passes without the second having begun.
const EVERY_MS = 200;

function setUp() {
  const queue = watchedQueue();
  const seen: string[] = [];
  const report = vi.fn<(error: Error) => void>();
  const start = (maintainEveryMs = EVERY_MS) =>
    runWorker({
      jobs: queue.jobs,
      handlers: { "email.send": async ({ data }) => void seen.push(data.notificationId) },
      maintainEveryMs,
      report,
    });
  const passes = (count: number) =>
    vi.waitFor(() => expect(queue.jobs.maintain).toHaveBeenCalledTimes(count), {
      interval: 5,
    });
  return { ...queue, seen, report, start, passes };
}

describe("a worker", () => {
  it("handles jobs as they arrive", async () => {
    const { send, seen, start } = setUp();
    const worker = await start();
    await send("one");
    await vi.waitFor(() => expect(seen).toEqual(["one"]));
    await worker.stop();
  });

  it("maintains the queue at once, and then at each interval", async () => {
    const { jobs, start, passes } = setUp();
    const worker = await start();
    expect(jobs.maintain).toHaveBeenCalledTimes(1);
    await wait(EVERY_MS / 2);
    expect(jobs.maintain).toHaveBeenCalledTimes(1);
    await passes(2);
    await passes(3);
    await worker.stop();
  });

  it("reports maintenance that fails, and tries again", async () => {
    const { jobs, report, start, passes } = setUp();
    const failure = new Error("no database");
    jobs.maintain.mockRejectedValueOnce(failure);
    const worker = await start();
    await passes(2);
    expect(report.mock.calls).toEqual([[failure]]);
    await worker.stop();
  });

  it("waits for a pass to end before timing the next", async () => {
    const { jobs, start } = setUp();
    jobs.maintain.mockImplementation(() => wait(150));
    const worker = await start(5);
    await wait(100);
    expect(jobs.maintain).toHaveBeenCalledTimes(1);
    await worker.stop();
  });

  it("stops maintaining and closes the queue when stopped, without waiting out the interval", async () => {
    const { jobs, start } = setUp();
    const worker = await start(60_000);
    await worker.stop();
    expect(jobs.close).toHaveBeenCalled();
    const short = setUp();
    const another = await short.start(10);
    await another.stop();
    await wait(100);
    expect(short.jobs.maintain).toHaveBeenCalledTimes(1);
  });

  it("is not stopped until the pass in progress and the queue are done", async () => {
    const { jobs, start } = setUp();
    const steps: string[] = [];
    const later = (step: string, ms: number) => async () => {
      await wait(ms);
      steps.push(step);
    };
    jobs.maintain.mockImplementation(later("maintained", 100));
    jobs.close.mockImplementation(later("closed", 20));
    const worker = await start();
    await worker.stop();
    steps.push("stopped");
    expect(steps).toEqual(["closed", "maintained", "stopped"]);
  });

  it("fails to start, and maintains nothing, when the queue can't be worked", async () => {
    const { jobs, start } = setUp();
    jobs.work.mockRejectedValue(new Error("Queue email.send does not exist"));
    await expect(start(5)).rejects.toThrow("does not exist");
    await wait(50);
    expect(jobs.maintain).not.toHaveBeenCalled();
  });
});
