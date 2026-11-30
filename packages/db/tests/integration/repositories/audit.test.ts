// The record of important changes in PostgreSQL. That nothing can change or
// remove it is the database's own guarantee (schema/records.test.ts).
import { SYSTEM_ACTOR, type AuditEvent, type Role } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createAuditLog } from "../../../src/repositories/audit";
import { createUserRepository } from "../../../src/repositories/user";
import { auditEvent } from "../../../src/schema/audit";
import { user } from "../../../src/schema/identity";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const history = createAuditLog();

const ID = "00000000-0000-4000-8000-000000000001";

const EVENT: AuditEvent<Role> = {
  actorRole: SYSTEM_ACTOR,
  action: "user.added",
  entityType: "user",
  entityId: "00000000-0000-4000-8000-000000000002",
};

// @ts-expect-error A person who acted is named: only the system has no ID.
export const NAMELESS: AuditEvent<Role> = { ...EVENT, actorRole: "admin" };

const record = (event: AuditEvent<Role> = EVENT) =>
  database.run((context) => history.record(context, event));
const rows = () => database.write((session) => session.select().from(auditEvent));

describe("recording a change", () => {
  it("keeps who did what to which record, and when", async () => {
    const { id: actorUserId } = await database.addUser();
    const event: AuditEvent<Role> = {
      ...EVENT,
      actorRole: "admin",
      actorUserId,
      before: { status: "draft", note: null },
      after: { status: "active", count: 2, checked: true },
    };
    await record(event);
    expect(await rows()).toEqual([
      { ...event, id: expect.any(String), at: expect.any(Date), ip: null },
    ]);
  });

  it("needs no person for what the system did", async () => {
    await record();
    expect(await rows()).toEqual([
      expect.objectContaining({ actorUserId: null, actorRole: "system", before: null }),
    ]);
  });

  it("takes only what an event holds from an object that holds more", async () => {
    const more = { ...EVENT, at: new Date(0), ip: "203.0.113.9" };
    await record(more);
    const [saved] = await rows();
    expect(saved.ip).toBeNull();
    expect(saved.at.getTime()).toBeGreaterThan(0);
  });

  it("adds an event with an ID of its own once", async () => {
    await record({ ...EVENT, id: ID });
    await record({ ...EVENT, id: ID, action: "user.changed" });
    expect(await rows()).toEqual([expect.objectContaining({ id: ID, action: "user.added" })]);
  });

  it("adds each event without one", async () => {
    await record();
    await record();
    expect(await rows()).toHaveLength(2);
  });

  it("fails for a person who does not exist", async () => {
    await expect(record({ ...EVENT, actorRole: "admin", actorUserId: ID })).rejects.toMatchObject({
      cause: { constraint: "audit_event_actor_user_id_user_id_fk" },
    });
  });
});

describe("a change and its record", () => {
  const users = createUserRepository();
  const addAndRecord = (then: () => void) =>
    database.run(async (context) => {
      const added = await users.add(context, { email: "person@example.test" });
      if (!added) throw new Error("not saved");
      await history.record(context, { ...EVENT, entityId: added.id });
      then();
    });
  const saved = async () => ({
    users: (await database.write((session) => session.select().from(user))).length,
    events: (await rows()).length,
  });

  it("are saved together", async () => {
    await addAndRecord(() => {});
    await expect(saved()).resolves.toEqual({ users: 1, events: 1 });
  });

  it("are both undone when the work fails", async () => {
    const failed = addAndRecord(() => {
      throw new Error("Something else went wrong.");
    });
    await expect(failed).rejects.toThrow("Something else went wrong.");
    await expect(saved()).resolves.toEqual({ users: 0, events: 0 });
  });
});
