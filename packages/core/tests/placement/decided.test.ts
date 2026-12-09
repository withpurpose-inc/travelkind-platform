// Who is told when changes are asked for, and when (docs/05, `placement.changes_requested`).
import { describe, expect, it, vi } from "vitest";
import { tellChangesRequested, type JobQueue, type TransactionContext, type User } from "../../src";

const HOST: User = { id: "h1", version: 1, email: "h1@example.test", createdAt: new Date(0) };
const DECIDED = { submissionId: "s1", userId: "h1", link: "https://app.test/p" };

function telling(host?: User) {
  const add = vi.fn(async () => "n1" as string | undefined);
  const jobs = { enqueue: vi.fn(async () => {}) } as unknown as JobQueue;
  const tell = tellChangesRequested({
    users: { find: async () => host },
    notifications: { add },
    jobs,
  });
  return { run: () => tell({} as TransactionContext, DECIDED), add, jobs };
}

describe("telling of changes asked for", () => {
  it("asks the Host who submitted it to act, with the link, once for the submission", async () => {
    const { run, add, jobs } = telling(HOST);
    await run();
    expect(add).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      eventType: "placement.changes_requested",
      templateKey: "placement.changes_requested",
      dedupeKey: "placement.changes_requested:s1",
      role: "host_member",
      purpose: "action",
      recipientEmail: "h1@example.test",
      recipientUserId: "h1",
      data: { link: "https://app.test/p" },
    });
    expect(jobs.enqueue).toHaveBeenCalledOnce();
  });

  it("tells no one when the Host is gone", async () => {
    const { run, add, jobs } = telling();
    await run();
    expect(add).not.toHaveBeenCalled();
    expect(jobs.enqueue).not.toHaveBeenCalled();
  });
});
