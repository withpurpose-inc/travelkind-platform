// Saving a message that signs someone in: what it carries goes with the job
// alone.
import { describe, expect, it, vi } from "vitest";
import { queueSignInMessage, type JobQueue, type SignInMessage } from "../../src";
import { inMemory } from "./memory";

const MESSAGE: SignInMessage<"volunteer", "account.code_requested"> = {
  event: "account.code_requested",
  role: "volunteer",
  recipientEmail: "person@example.test",
  recipientUserId: "u1",
  secret: { code: "481516" },
  validUntil: new Date("2026-12-01T10:10:00Z"),
};

function setUp() {
  const memory = inMemory();
  const enqueue = vi.fn<JobQueue["enqueue"]>(async () => {});
  const jobs = { enqueue, work: vi.fn(), drain: vi.fn() };
  const add = vi.fn(memory.notifications.add);
  const queue = () =>
    memory.transaction.run((context) =>
      queueSignInMessage({ notifications: { add }, jobs }, context, MESSAGE),
    );
  return { enqueue, add, queue };
}

describe("a message that signs someone in", () => {
  it("is saved by the rule of its event, without what signs in", async () => {
    const { add, queue } = setUp();
    await queue();
    expect(add.mock.calls[0][1]).toEqual({
      eventType: "account.code_requested",
      templateKey: "account.code_requested",
      role: "volunteer",
      purpose: "action",
      recipientEmail: "person@example.test",
      recipientUserId: "u1",
      data: {},
    });
    expect(JSON.stringify(add.mock.calls[0][1])).not.toContain("481516");
  });

  it("goes by the sign-in queue, whose job holds the code and its time", async () => {
    const { enqueue, queue } = setUp();
    await queue();
    expect(enqueue.mock.calls.map((call) => call.slice(1))).toEqual([
      [
        "email.auth",
        {
          notificationId: "n1",
          secret: { code: "481516" },
          validUntil: "2026-12-01T10:10:00.000Z",
        },
      ],
    ]);
  });

  it("has no job when nothing new was saved", async () => {
    const { add, enqueue, queue } = setUp();
    add.mockResolvedValueOnce(undefined);
    await queue();
    expect(enqueue).not.toHaveBeenCalled();
  });
});
