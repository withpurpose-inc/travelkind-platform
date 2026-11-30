// The message that shows email is delivered.
import {
  RecipientNotAllowedError,
  type JobQueue,
  type NotificationDraft,
  type Role,
} from "@travelkind/core";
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

  it("takes an address the allow-list lets through", async () => {
    const { dependencies, drafts } = setUp();
    const allowedRecipients = ["@Team.example.test"];
    await queueTestEmail({ ...dependencies, allowedRecipients }, "someone@team.example.test");
    expect(drafts).toHaveLength(1);
  });

  // It would be saved, then held back with nothing said.
  it("refuses an address the allow-list holds back, saving nothing", async () => {
    const { dependencies, drafts, enqueue } = setUp();
    const allowedRecipients = ["@team.example.test"];
    const queued = queueTestEmail({ ...dependencies, allowedRecipients }, "someone@example.test");
    await expect(queued).rejects.toBeInstanceOf(RecipientNotAllowedError);
    expect(drafts).toEqual([]);
    expect(enqueue).not.toHaveBeenCalled();
  });
});
