// What the sign-in job does with a message that can't be sent. The rules behind
// it are tested in packages/core.
import type { Delivery, EmailSender, Notification } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { notificationHandlers } from "../../src/jobs/notification-handlers";

function setUp(send: EmailSender["send"]) {
  const found: Notification = {
    id: "n1",
    version: 1,
    status: "queued",
    recipientEmail: "person@example.test",
    templateKey: "account.code_requested",
    data: {},
  };
  const recorded: Delivery[] = [];
  const report = vi.fn<(error: Error) => void>();
  const handlers = notificationHandlers({
    transaction: createFakeTransaction(),
    notifications: {
      find: async () => found,
      record: async (_context, _read, delivery) => void recorded.push(delivery),
    },
    sender: { send },
    render: async () => ({ subject: "s", text: "t", html: "h" }),
    report,
  });
  const run = (lastAttempt: boolean, validForMs = 60_000) =>
    handlers["email.auth"]?.({
      data: {
        notificationId: "n1",
        secret: { code: "481516" },
        validUntil: new Date(Date.now() + validForMs).toISOString(),
      },
      lastAttempt,
    });
  return { run, recorded, report };
}

const refuse = async () => {
  throw new Error("refused");
};
const accept = async () => ({ provider: "test", messageId: "m1" });

const reports = (report: ReturnType<typeof setUp>["report"]) =>
  report.mock.calls.map(([error]) => error.message);

describe("the email.auth job", () => {
  it("sends the message it names", async () => {
    const { run, recorded, report } = setUp(accept);
    await run(false);
    expect(recorded).toMatchObject([{ status: "sent" }]);
    expect(report).not.toHaveBeenCalled();
  });

  it("fails, to be tried again, when the provider refuses", async () => {
    const { run, recorded, report } = setUp(refuse);
    await expect(run(false)).rejects.toThrow("not kept");
    expect(recorded).toMatchObject([{ status: "queued" }]);
    expect(report).not.toHaveBeenCalled();
  });

  it("gives the message up and says so when its last attempt fails", async () => {
    const { run, recorded, report } = setUp(refuse);
    await expect(run(true)).rejects.toThrow("not kept");
    expect(recorded.at(-1)).toEqual({ status: "failed" });
    expect(reports(report)).toEqual(["Notification n1 could not be delivered"]);
  });

  it("gives up one whose time has passed, without sending it", async () => {
    const send = vi.fn(accept);
    const { run, recorded, report } = setUp(send);
    await run(false, -1);
    expect(send).not.toHaveBeenCalled();
    expect(recorded).toEqual([{ status: "failed" }]);
    expect(reports(report)).toEqual(["Notification n1 could not be delivered"]);
  });
});
