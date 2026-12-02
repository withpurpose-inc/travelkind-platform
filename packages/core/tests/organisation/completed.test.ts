// Telling a Host that their details are complete.
import { describe, expect, it, vi } from "vitest";
import { tellDetailsCompleted } from "../../src";
import { actor, HOST, inMemory, organisation } from "./memory";

const LINK = "https://app.example.test/host/organisation/review";

function setUp(found: { id: string; email: string } | undefined) {
  const memory = inMemory();
  const added: unknown[] = [];
  const dependencies = {
    users: { find: vi.fn(async () => found && { ...found, version: 1 }) },
    notifications: { add: vi.fn(async (_: unknown, draft: unknown) => (added.push(draft), "n1")) },
    jobs: { enqueue: vi.fn() },
  };
  const told = tellDetailsCompleted(dependencies as never);
  const run = () => memory.transaction.run((context) => told(context, HOST, organisation(), LINK));
  return { run, added, ...dependencies };
}

describe("telling a Host that the details are complete", () => {
  it("queues a message to the person, with the link, once for the organisation", async () => {
    const { run, added, jobs } = setUp({ id: HOST.userId, email: "host@example.test" });
    await run();
    expect(added).toEqual([
      {
        eventType: "organisation.details_completed",
        templateKey: "organisation.details_completed",
        dedupeKey: `organisation.details_completed:${organisation().id}`,
        role: "host_member",
        purpose: "information",
        recipientEmail: "host@example.test",
        recipientUserId: HOST.userId,
        data: { link: LINK },
      },
    ]);
    expect(jobs.enqueue).toHaveBeenCalledWith(expect.anything(), "email.send", {
      notificationId: "n1",
    });
  });

  it("queues nothing for a person who is not saved", async () => {
    const { run, added } = setUp(undefined);
    await run();
    expect(added).toEqual([]);
    expect(actor("x")).toBeDefined();
  });
});
