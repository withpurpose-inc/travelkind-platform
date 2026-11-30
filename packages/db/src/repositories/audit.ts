// The record of important changes (docs/03 §6). Rows are only ever added.
import type { AuditLog, Role } from "@travelkind/core";
import { auditEvent } from "../schema/audit";
import { sessionOf } from "../transaction";

export const createAuditLog = (): AuditLog<Role> => ({
  async record(context, event) {
    // Named one by one: the time and the address are not the caller's to set.
    const { id, actorUserId, actorRole, action, entityType, entityId, before, after } = event;
    await sessionOf(context)
      .insert(auditEvent)
      .values({ id, actorUserId, actorRole, action, entityType, entityId, before, after })
      .onConflictDoNothing({ target: auditEvent.id });
  },
});
