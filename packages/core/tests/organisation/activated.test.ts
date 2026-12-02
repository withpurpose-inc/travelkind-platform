// Telling a Host that the organisation is active.
import { describe, expect, it, vi } from "vitest";
import { tellActivated } from "../../src";
import { HOST, inMemory, organisation } from "./memory";

describe("telling a Host that the organisation is active", () => {
  it("queues a message with the link, once for the organisation, or none for nobody saved", async () => {
    const memory = inMemory();
    const added: unknown[] = [];
    const found = { id: HOST.userId, email: "host@example.test", version: 1 };
    const dependencies = (user: typeof found | undefined) => ({
      users: { find: vi.fn(async () => user) },
      notifications: {
        add: vi.fn(async (_: unknown, draft: unknown) => (added.push(draft), "n1")),
      },
      jobs: { enqueue: vi.fn() },
    });
    const run = (user: typeof found | undefined) =>
      memory.transaction.run((context) =>
        tellActivated(dependencies(user) as never)(
          context,
          HOST,
          organisation(),
          "https://x.test/host",
        ),
      );
    await run(undefined);
    expect(added).toEqual([]);
    await run(found);
    expect(added).toEqual([
      expect.objectContaining({
        eventType: "host.activated",
        dedupeKey: `host.activated:${organisation().id}`,
        recipientEmail: "host@example.test",
        data: { link: "https://x.test/host" },
      }),
    ]);
  });
});
