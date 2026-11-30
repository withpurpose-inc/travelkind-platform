// Finding messages that have waited to be sent.
import { NOTIFICATION_STATUSES } from "@travelkind/core";
import { afterEach, describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createHealthDatabase } from "../../../src";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const closing: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of closing.splice(0)) await close();
});

// A message with the status, saved that many seconds ago.
const saved = (status: string, secondsAgo: number) =>
  query(
    database.url(),
    `INSERT INTO notification
       (event_type, recipient_email, role, template_key, purpose, status, created_at)
     VALUES ('test', 'someone@example.test', 'admin', 'test', 'information', '${status}',
       now() - interval '${secondsAgo} seconds')`,
  );

// Whether any message has been queued for a minute.
async function waiting() {
  const health = createHealthDatabase({ url: database.url(), answerWithinMs: 5000 });
  closing.push(health.close);
  return health.deliveries.hasQueuedFor(60);
}

describe("looking for a message that has waited", () => {
  it("finds none where there are none", async () => {
    await expect(waiting()).resolves.toBe(false);
  });

  it("finds one queued for longer", async () => {
    await saved("queued", 5);
    await saved("queued", 61);
    await expect(waiting()).resolves.toBe(true);
  });

  it("leaves one queued for less", async () => {
    await saved("queued", 55);
    await expect(waiting()).resolves.toBe(false);
  });

  it.each(NOTIFICATION_STATUSES.filter((status) => status !== "queued"))(
    "leaves an old one that is %s",
    async (status) => {
      await saved(status, 3600);
      await expect(waiting()).resolves.toBe(false);
    },
  );
});
