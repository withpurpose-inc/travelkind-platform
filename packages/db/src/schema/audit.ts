// The record of important changes. Rows are only ever added: triggers in a
// migration refuse statements that change or remove them (docs/03 §6).
import { ROLES, SYSTEM_ACTOR } from "@travelkind/core";
import { check, index, inet, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { holdsOneOf, id, moment } from "./columns";
import { user } from "./identity";

const ACTOR_ROLES = [...ROLES, SYSTEM_ACTOR] as const;

export const auditEvent = pgTable(
  "audit_event",
  {
    id: id(),
    actorUserId: uuid("actor_user_id").references(() => user.id),
    actorRole: text("actor_role", { enum: ACTOR_ROLES }).notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    at: moment("at").notNull().defaultNow(),
    ip: inet("ip"),
  },
  (table) => [
    // The activity history of one record, in order.
    index("audit_event_entity").on(table.entityType, table.entityId, table.at),
    check("audit_event_actor_role_known", holdsOneOf(table.actorRole, ACTOR_ROLES)),
  ],
);
