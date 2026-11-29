// What the email jobs do with what they carry. The rules behind them are tested
// in packages/core.
import type { Delivery, Notification } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFakeEmailSender } from "../../src/adapters/email/fake";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { notificationHandlers } from "../../src/jobs/notification-handlers";
import { placeholderMessage } from "../../src/jobs/placeholder-message";

// One saved notification, and what is recorded about it.
function setUp(status: Notification["status"] = "queued") {
  const found: Notification = {
    id: "n1",
    version: 1,
    status,
    recipientEmail: "volunteer@example.test",
    templateKey: "test.sent",
    data: {},
  };
  const recorded: Delivery[] = [];
  const sender = createFakeEmailSender();
  const report = vi.fn<(error: Error) => void>();
  const handlers = notificationHandlers({
    transaction: createFakeTransaction(),
    notifications: {
      find: async (_context, id) => (id === found.id ? found : undefined),
      record: async (_context, _read, delivery) => void recorded.push(delivery),
    },
    sender,
    render: placeholderMessage,
    report,
  });
  const job = { data: { notificationId: "n1" }, lastAttempt: false };
  return { handlers, recorded, sender, report, job };
}

describe("the email.send job", () => {
  it("sends the notification it names", async () => {
    const { handlers, recorded, sender, report, job } = setUp();
    await handlers["email.send"]?.(job);
    expect(sender.sent.map((message) => message.to)).toEqual(["volunteer@example.test"]);
    expect(recorded).toMatchObject([{ status: "sent", provider: "fake" }]);
    expect(report).not.toHaveBeenCalled();
  });
});

describe("the email.failed job", () => {
  it("marks the notification failed and reports it, without sending", async () => {
    const { handlers, recorded, sender, report, job } = setUp();
    await handlers["email.failed"]?.(job);
    expect(recorded).toEqual([{ status: "failed" }]);
    expect(sender.sent).toEqual([]);
    expect(report.mock.calls.map(([error]) => error.message)).toEqual([
      "Notification n1 could not be delivered",
    ]);
  });

  it("reports nothing for one that was sent after all", async () => {
    const { handlers, recorded, report, job } = setUp("sent");
    await handlers["email.failed"]?.(job);
    expect(recorded).toEqual([]);
    expect(report).not.toHaveBeenCalled();
  });
});
