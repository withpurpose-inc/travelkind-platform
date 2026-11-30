// `trigger` job mode: a run on request, and one right after a change.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drainSoon, triggeredRun } from "../../src/jobs/triggered-run";
import { watchedQueue } from "./managed-queue";

const NOW = new Date("2030-01-01T00:00:00.000Z");

// Only the clock: the queue's own waits are real.
beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ["Date"] }));
afterEach(() => vi.useRealTimers());

function setUp() {
  const queue = watchedQueue();
  const seen: string[] = [];
  const handlers = {
    "email.send": async ({ data }: { data: { notificationId: string } }) =>
      void seen.push(data.notificationId),
  };
  return { ...queue, seen, run: { jobs: queue.jobs, handlers, runSeconds: 20 } };
}

const deadline = new Date("2030-01-01T00:00:20.000Z");

describe("a triggered run", () => {
  it("maintains the queue, then handles the due jobs within its time", async () => {
    const { jobs, send, seen, run } = setUp();
    await send("one");
    const order: string[] = [];
    jobs.maintain.mockImplementation(async () => void order.push(`maintain, ${seen.length} sent`));
    await triggeredRun(run);
    expect(order).toEqual(["maintain, 0 sent"]);
    expect(seen).toEqual(["one"]);
    expect(jobs.drain).toHaveBeenCalledExactlyOnceWith(run.handlers, deadline);
  });

  it("counts the time maintenance takes against its own", async () => {
    const { jobs, run } = setUp();
    jobs.maintain.mockImplementation(async () => {
      vi.setSystemTime(new Date(NOW.getTime() + 15_000));
    });
    await triggeredRun(run);
    expect(jobs.drain).toHaveBeenCalledExactlyOnceWith(run.handlers, deadline);
  });

  it("fails, handling nothing, when maintenance does", async () => {
    const { jobs, run } = setUp();
    jobs.maintain.mockRejectedValue(new Error("no database"));
    await expect(triggeredRun(run)).rejects.toThrow("no database");
    expect(jobs.drain).not.toHaveBeenCalled();
  });
});

describe("a run right after a change", () => {
  it("handles the due jobs within its time, leaving maintenance to the scheduler", async () => {
    const { jobs, send, seen, run } = setUp();
    await send("one");
    await drainSoon(run);
    expect(seen).toEqual(["one"]);
    expect(jobs.drain).toHaveBeenCalledExactlyOnceWith(run.handlers, deadline);
    expect(jobs.maintain).not.toHaveBeenCalled();
  });
});
