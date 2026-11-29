// What the database itself guarantees about notifications and the audit record.
import {
  NOTIFICATION_PURPOSES,
  NOTIFICATION_STATUSES,
  ROLES,
  SYSTEM_ACTOR,
} from "@travelkind/core";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { auditEvent } from "../../../src/schema/audit";
import { notification } from "../../../src/schema/notification";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();
const NOBODY = "00000000-0000-0000-0000-000000000000";

const MESSAGE = {
  eventType: "test.event",
  recipientEmail: "person@example.test",
  role: "volunteer",
  templateKey: "email.test",
  purpose: "information",
} as const;

const EVENT = {
  actorRole: SYSTEM_ACTOR,
  action: "created",
  entityType: "user",
  entityId: "00000000-0000-0000-0000-000000000001",
} as const;

const save = (values: Partial<typeof notification.$inferInsert> = {}) =>
  database.refusal((session) => session.insert(notification).values({ ...MESSAGE, ...values }));

describe("notification", () => {
  it("starts queued, with empty data", async () => {
    const [saved] = await database.write((s) => s.insert(notification).values(MESSAGE).returning());
    expect(saved).toMatchObject({ status: "queued", data: {}, version: 1, sentAt: null });
  });

  it("accepts every status, purpose and role core lists", async () => {
    for (const status of NOTIFICATION_STATUSES)
      await expect(save({ status })).resolves.toBe("accepted");
    for (const purpose of NOTIFICATION_PURPOSES)
      await expect(save({ purpose })).resolves.toBe("accepted");
    for (const role of ROLES) await expect(save({ role })).resolves.toBe("accepted");
  });

  it.each(["status", "purpose", "role"])("refuses a %s core does not list", async (column) => {
    await save();
    await expect(
      database.refusal((session) =>
        session.execute(sql`UPDATE notification SET ${sql.identifier(column)} = 'system'`),
      ),
    ).resolves.toBe(`notification_${column}_known`);
  });

  it("can only be addressed to a user who exists", async () => {
    await expect(save({ recipientUserId: NOBODY })).resolves.toBe(
      "notification_recipient_user_id_user_id_fk",
    );
  });

  it("saves a dedupe key once", async () => {
    await expect(save({ dedupeKey: "fee.due:1" })).resolves.toBe("accepted");
    await expect(save({ dedupeKey: "fee.due:2" })).resolves.toBe("accepted");
    await expect(save({ dedupeKey: "fee.due:1" })).resolves.toBe("notification_dedupe_key_unique");
  });

  it("allows any number without a dedupe key", async () => {
    await expect(save()).resolves.toBe("accepted");
    await expect(save()).resolves.toBe("accepted");
  });
});

describe("audit_event", () => {
  const record = () => database.write((session) => session.insert(auditEvent).values(EVENT));

  it("records every role core lists, and the system", async () => {
    for (const actorRole of [...ROLES, SYSTEM_ACTOR]) {
      await expect(
        database.refusal((s) => s.insert(auditEvent).values({ ...EVENT, actorRole })),
      ).resolves.toBe("accepted");
    }
  });

  it("can only name a user who exists as the actor", async () => {
    await expect(
      database.refusal((s) => s.insert(auditEvent).values({ ...EVENT, actorUserId: NOBODY })),
    ).resolves.toBe("audit_event_actor_user_id_user_id_fk");
  });

  it("refuses an actor role nobody lists", async () => {
    await expect(
      database.refusal((session) =>
        session.execute(
          sql`INSERT INTO audit_event (actor_role, action, entity_type, entity_id)
              VALUES ('guest', 'created', 'user', ${EVENT.entityId})`,
        ),
      ),
    ).resolves.toBe("audit_event_actor_role_known");
  });

  it.each([
    ["changed", "UPDATE audit_event SET action = 'rewritten'"],
    ["removed", "DELETE FROM audit_event"],
    ["emptied", "TRUNCATE audit_event"],
    ["emptied along with its users", 'TRUNCATE "user" CASCADE'],
  ])("is never %s", async (_, statement) => {
    await record();
    await expect(query(database.url(), statement)).rejects.toThrow("never changed or removed");
    const rows = await query(database.url(), "SELECT action FROM audit_event");
    expect(rows).toEqual([{ action: "created" }]);
  });
});
