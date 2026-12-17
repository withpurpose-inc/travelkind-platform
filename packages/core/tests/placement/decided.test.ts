// Who is told when changes are asked for, and when (docs/05, `placement.changes_requested`).
import { describe, expect, it, vi } from "vitest";
import { tellChangesRequested, tellPublished, type TransactionContext, type User } from "../../src";
import { notingJobQueue } from "../ports/noting-job-queue";

const HOST: User = { id: "h1", version: 1, email: "h1@example.test", createdAt: new Date(0) };
const DECIDED = { submissionId: "s1", userId: "h1", link: "https://app.test/p" };

function telling(host?: User, make = tellChangesRequested) {
  const add = vi.fn(async () => "n1" as string | undefined);
  const { jobs, enqueue } = notingJobQueue();
  const tell = make({
    users: { find: async () => host },
    notifications: { add },
    jobs,
  });
  return { run: () => tell({} as TransactionContext, DECIDED), add, enqueue };
}

describe("telling of changes asked for", () => {
  it("asks the Host who submitted it to act, with the link, once for the submission", async () => {
    const { run, add, enqueue } = telling(HOST);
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
    expect(enqueue).toHaveBeenCalledOnce();
  });

  it("tells no one when the Host is gone", async () => {
    const { run, add, enqueue } = telling();
    await run();
    expect(add).not.toHaveBeenCalled();
    expect(enqueue).not.toHaveBeenCalled();
  });
});

describe("telling of publication", () => {
  it("tells the Host who submitted it, as information, with the link, once for the submission", async () => {
    const { run, add, enqueue } = telling(HOST, tellPublished);
    await run();
    expect(add).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      eventType: "placement.published",
      templateKey: "placement.published",
      dedupeKey: "placement.published:s1",
      role: "host_member",
      purpose: "information",
      recipientEmail: "h1@example.test",
      recipientUserId: "h1",
      data: { link: "https://app.test/p" },
    });
    expect(enqueue).toHaveBeenCalledOnce();
  });

  it("tells no one when the Host is gone", async () => {
    const { run, add } = telling(undefined, tellPublished);
    await run();
    expect(add).not.toHaveBeenCalled();
  });
});
