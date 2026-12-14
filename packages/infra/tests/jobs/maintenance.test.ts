// A pass of maintenance: the queue's, then the app's. What it gives up is decided
// in packages/core.
import { SIGN_IN_RATE_LIMITS, type Notification } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { RATE_LIMIT_RETAIN_SECONDS, withAppMaintenance } from "../../src/jobs/maintenance";
import { TRIGGER_LIMIT } from "../../src/jobs/trigger-access";

function setUp() {
  const order: string[] = [];
  const found: Notification = {
    id: "n1",
    version: 1,
    status: "queued",
    recipientEmail: "person@example.test",
    templateKey: "account.code_requested",
    data: {},
  };
  const queue = {
    maintain: vi.fn(async () => void order.push("queue")),
    close: vi.fn(async () => {}),
    enqueue: vi.fn(),
    work: vi.fn(),
    drain: vi.fn(),
  };
  const queuedOlderThan = vi.fn(async () => {
    order.push("app");
    return ["n1", "n2"];
  });
  const removeOlderThan = vi.fn<(seconds: number) => Promise<number>>(async () => {
    order.push("limits");
    return 4;
  });
  const report = vi.fn<(error: Error) => void>();
  const sweepMedia = {
    run: vi.fn<() => Promise<void>>(async () => void order.push("media")),
    stop: vi.fn(async () => {}),
  };
  const jobs = withAppMaintenance({
    jobs: queue,
    transaction: createFakeTransaction(),
    notifications: {
      // Only the first is still there to be marked.
      find: async (_context, id) => (id === found.id ? found : undefined),
      record: async () => {},
      queuedOlderThan,
    },
    rateLimits: { removeOlderThan },
    sweepMedia,
    report,
  });
  return { jobs, sweepMedia, queue, queuedOlderThan, removeOlderThan, report, order };
}

describe("a pass of maintenance", () => {
  it("tends the queue, then gives up what the queue can no longer run", async () => {
    const { jobs, report, order } = setUp();
    await jobs.maintain();
    expect(order).toEqual(["queue", "app", "limits", "media"]);
    expect(report.mock.calls.map(([error]) => error.message)).toEqual([
      "Notification n1 could not be delivered",
    ]);
  });

  // A job waits 10 minutes to be run, and may then run for 1.
  it("gives up a message once its job can't be running any more", async () => {
    const { jobs, queuedOlderThan } = setUp();
    await jobs.maintain();
    expect(queuedOlderThan).toHaveBeenCalledWith(
      expect.anything(),
      ["account.code_requested", "account.new_email_code", "admin.invited"],
      11 * 60,
    );
  });

  it("gives up nothing, and removes no counts, when the queue could not be tended", async () => {
    const { jobs, queue, queuedOlderThan, removeOlderThan } = setUp();
    queue.maintain.mockRejectedValueOnce(new Error("The database is away."));
    await expect(jobs.maintain()).rejects.toThrow("The database is away.");
    expect(queuedOlderThan).not.toHaveBeenCalled();
    expect(removeOlderThan).not.toHaveBeenCalled();
  });

  it("sweeps the image files last, and not when the pass failed before it", async () => {
    const { jobs, queue, sweepMedia } = setUp();
    queue.maintain.mockRejectedValueOnce(new Error("The database is away."));
    await expect(jobs.maintain()).rejects.toThrow();
    expect(sweepMedia.run).not.toHaveBeenCalled();
    await jobs.maintain();
    expect(sweepMedia.run).toHaveBeenCalledOnce();
  });

  it("does not wait for the sweep, so that a long one holds up nothing", async () => {
    const { jobs, sweepMedia } = setUp();
    sweepMedia.run.mockReturnValueOnce(new Promise<void>(() => {}));
    const slow = new Promise<string>((resolve) => setTimeout(() => resolve("held up"), 200));
    await expect(Promise.race([jobs.maintain().then(() => "done"), slow])).resolves.toBe("done");
  });

  it("does the rest where no files are kept", async () => {
    const { removeOlderThan } = setUp();
    const bare = withAppMaintenance({
      jobs: {
        maintain: async () => {},
        close: async () => {},
        enqueue: vi.fn(),
        work: vi.fn(),
        drain: vi.fn(),
      },
      transaction: createFakeTransaction(),
      notifications: {
        find: async () => undefined,
        record: async () => {},
        queuedOlderThan: async () => [],
      },
      rateLimits: { removeOlderThan },
      report: vi.fn(),
    });
    await expect(bare.maintain()).resolves.toBeUndefined();
    expect(removeOlderThan).toHaveBeenCalledOnce();
    await expect(bare.close()).resolves.toBeUndefined();
  });

  it("removes the rate limit's counts once the longest window is over", async () => {
    const { jobs, removeOlderThan } = setUp();
    await jobs.maintain();
    expect(removeOlderThan).toHaveBeenCalledExactlyOnceWith(RATE_LIMIT_RETAIN_SECONDS);
  });
});

describe("how long a count is kept", () => {
  it("is as long as the longest window of any limit, so that none still open is removed", () => {
    const windows = [
      TRIGGER_LIMIT.windowSeconds,
      ...Object.values(SIGN_IN_RATE_LIMITS).flatMap((step) =>
        Object.values(step).map(({ windowSeconds }) => windowSeconds),
      ),
    ];
    expect(RATE_LIMIT_RETAIN_SECONDS).toBe(Math.max(...windows));
    expect(RATE_LIMIT_RETAIN_SECONDS).toBeGreaterThan(TRIGGER_LIMIT.windowSeconds);
    for (const window of windows) expect(RATE_LIMIT_RETAIN_SECONDS).toBeGreaterThanOrEqual(window);
  });
});

describe("the queue a pass of maintenance wraps", () => {
  it("has not closed until the sweep has stopped too", async () => {
    const { jobs, queue, sweepMedia } = setUp();
    let release = () => {};
    sweepMedia.stop.mockReturnValueOnce(new Promise<void>((resolve) => (release = resolve)));
    let closed = false;
    const closing = jobs.close().then(() => (closed = true));
    await new Promise((resolve) => setImmediate(resolve));
    // The queue is told at once, without waiting on the sweep.
    expect(queue.close).toHaveBeenCalledOnce();
    expect(closed).toBe(false);
    release();
    await closing;
  });

  it("leaves the rest of the queue as it was", async () => {
    const { jobs, queue } = setUp();
    expect(jobs.enqueue).toBe(queue.enqueue);
    expect(jobs.drain).toBe(queue.drain);
  });
});
