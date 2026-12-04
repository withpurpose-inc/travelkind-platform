// The message that shows email is delivered.
import type { JobQueue, NotificationDraft, Role } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { queueTestEmail } from "../../src/jobs/test-email";

function setUp() {
  const drafts: NotificationDraft<Role>[] = [];
  const enqueue = vi.fn<JobQueue["enqueue"]>(async () => {});
  const dependencies = {
    transaction: createFakeTransaction(),
    notifications: {
      add: async (_context: object, draft: NotificationDraft<Role>) => {
        drafts.push(draft);
        return "n1";
      },
      find: async () => undefined,
      record: async () => {},
    },
    jobs: { enqueue, work: vi.fn(), drain: vi.fn() },
  };
  return { dependencies, drafts, enqueue };
}

describe("the test email", () => {
  it("saves a notification to the address, and its send job", async () => {
    const { dependencies, drafts, enqueue } = setUp();
    await queueTestEmail(dependencies, "someone@example.test");
    expect(drafts).toEqual([
      {
        eventType: "system.test_email",
        recipientEmail: "someone@example.test",
        role: "admin",
        templateKey: "system.test_email",
        data: {},
        purpose: "information",
      },
    ]);
    expect(enqueue.mock.calls[0].slice(1)).toEqual(["email.send", { notificationId: "n1" }]);
  });

  it.each(["someone", "a@example.test, b@example.test"])(
    "refuses %j, saving nothing",
    async (to) => {
      const { dependencies, drafts, enqueue } = setUp();
      await expect(queueTestEmail(dependencies, to)).rejects.toThrow("single email address");
      expect(drafts).toEqual([]);
      expect(enqueue).not.toHaveBeenCalled();
    },
  );
});
