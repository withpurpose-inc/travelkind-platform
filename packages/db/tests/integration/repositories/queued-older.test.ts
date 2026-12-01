// Which messages are still waiting after a time, by the database's clock.
import { describe, expect, it } from "vitest";
import { createNotificationRepository } from "../../../src/repositories/notification";
import { notification } from "../../../src/schema/notification";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const notifications = createNotificationRepository();

// A saved message of the template, as old as that many seconds.
async function saved(templateKey: string, secondsAgo: number, status = "queued" as const) {
  const [row] = await database.write((session) =>
    session
      .insert(notification)
      .values({
        eventType: templateKey,
        templateKey,
        status,
        recipientEmail: "person@example.test",
        role: "volunteer",
        purpose: "action",
        createdAt: new Date(Date.now() - secondsAgo * 1000),
      })
      .returning({ id: notification.id }),
  );
  return row.id;
}

const older = (templateKeys: string[], seconds: number) =>
  database.run((context) => notifications.queuedOlderThan(context, templateKeys, seconds));

describe("messages queued longer than a time", () => {
  it("are those of the templates, saved at least that long ago", async () => {
    const one = await saved("a.one", 700);
    const two = await saved("a.two", 3000);
    await saved("a.one", 500);
    await saved("another", 3000);
    expect((await older(["a.one", "a.two"], 660)).sort()).toEqual([one, two].sort());
  });

  it.each(["sent", "failed", "suppressed"] as const)("leave out one %s", async (status) => {
    await saved("a.one", 700, status as "queued");
    await expect(older(["a.one"], 660)).resolves.toEqual([]);
  });

  it("are none when no template is named", async () => {
    await saved("a.one", 700);
    await expect(older([], 660)).resolves.toEqual([]);
  });
});
