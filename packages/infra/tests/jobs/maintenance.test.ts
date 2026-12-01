// A pass of maintenance: the queue's, then the app's. What it gives up is decided
// in packages/core.
import type { Notification } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { withAppMaintenance } from "../../src/jobs/maintenance";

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
  const report = vi.fn<(error: Error) => void>();
  const jobs = withAppMaintenance({
    jobs: queue,
    transaction: createFakeTransaction(),
    notifications: {
      // Only the first is still there to be marked.
      find: async (_context, id) => (id === found.id ? found : undefined),
      record: async () => {},
      queuedOlderThan,
    },
    report,
  });
  return { jobs, queue, queuedOlderThan, report, order };
}

describe("a pass of maintenance", () => {
  it("tends the queue, then gives up what the queue can no longer run", async () => {
    const { jobs, report, order } = setUp();
    await jobs.maintain();
    expect(order).toEqual(["queue", "app"]);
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
      ["account.code_requested", "admin.invited"],
      11 * 60,
    );
  });

  it("gives up nothing when the queue could not be tended", async () => {
    const { jobs, queue, queuedOlderThan } = setUp();
    queue.maintain.mockRejectedValueOnce(new Error("The database is away."));
    await expect(jobs.maintain()).rejects.toThrow("The database is away.");
    expect(queuedOlderThan).not.toHaveBeenCalled();
  });

  it("leaves the rest of the queue as it was", async () => {
    const { jobs, queue } = setUp();
    await jobs.close();
    expect(queue.close).toHaveBeenCalledOnce();
    expect(jobs.enqueue).toBe(queue.enqueue);
    expect(jobs.drain).toBe(queue.drain);
  });
});
