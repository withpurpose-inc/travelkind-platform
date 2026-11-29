// A message and the job that sends it are saved together.
import { describe, expect, it, vi } from "vitest";
import { queueNotification, type JobQueue, type NotificationDraft } from "../../src";
import { inMemory } from "./memory";

const DRAFT: NotificationDraft<string> = {
  eventType: "test.sent",
  recipientEmail: "volunteer@example.test",
  role: "volunteer",
  templateKey: "test.sent",
  data: {},
  purpose: "information",
};

function setUp() {
  const memory = inMemory();
  const enqueue = vi.fn<JobQueue["enqueue"]>(async () => {});
  const jobs: JobQueue = {
    enqueue,
    work: () => Promise.reject(new Error("not used")),
    drain: () => Promise.reject(new Error("not used")),
  };
  return { ...memory, enqueue, dependencies: { ...memory, jobs } };
}

describe("queueing a message", () => {
  it("saves it and its send job in the one transaction", async () => {
    const { saved, enqueue, transaction, dependencies } = setUp();
    await transaction.run(async (context) => {
      await queueNotification(dependencies, context, DRAFT);
      expect(enqueue.mock.calls).toEqual([[context, "email.send", { notificationId: "n1" }]]);
    });
    expect(saved.get("n1")).toMatchObject({ status: "queued", templateKey: "test.sent" });
  });

  it("saves no second job for a message already saved", async () => {
    const { saved, enqueue, transaction, dependencies } = setUp();
    const once = { ...DRAFT, dedupeKey: "fee-due:1" };
    for (let time = 0; time < 2; time += 1) {
      await transaction.run((context) => queueNotification(dependencies, context, once));
    }
    expect(saved.size).toBe(1);
    expect(enqueue).toHaveBeenCalledOnce();
  });

  it("fails when the job can't be saved, so that the change is undone", async () => {
    const { enqueue, transaction, dependencies } = setUp();
    enqueue.mockRejectedValue(new Error("no queue"));
    const change = transaction.run((context) => queueNotification(dependencies, context, DRAFT));
    await expect(change).rejects.toThrow("no queue");
  });
});
