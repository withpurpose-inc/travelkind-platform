// One message to one recipient, and what became of it. This is the Admin
// notification log (docs/05).
import { NOTIFICATION_PURPOSES, NOTIFICATION_STATUSES, ROLES } from "@travelkind/core";
import { check, index, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { changeable, holdsOneOf, moment } from "./columns";
import { user } from "./identity";

export const notification = pgTable(
  "notification",
  {
    ...changeable(),
    eventType: text("event_type").notNull(),
    // Stops a repeated job saving the same notification twice. Optional.
    dedupeKey: text("dedupe_key").unique(),
    recipientUserId: uuid("recipient_user_id").references(() => user.id),
    recipientEmail: text("recipient_email").notNull(),
    role: text("role", { enum: ROLES }).notNull(),
    templateKey: text("template_key").notNull(),
    // What is needed to render or resend. Never links with tokens, or private notes.
    data: jsonb("data").notNull().default({}),
    purpose: text("purpose", { enum: NOTIFICATION_PURPOSES }).notNull(),
    status: text("status", { enum: NOTIFICATION_STATUSES }).notNull().default("queued"),
    provider: text("provider"),
    providerMessageId: text("provider_message_id"),
    sentAt: moment("sent_at"),
    error: text("error"),
  },
  (table) => [
    // For finding messages that have waited too long.
    index("notification_status_created_at").on(table.status, table.createdAt),
    check("notification_role_known", holdsOneOf(table.role, ROLES)),
    check("notification_purpose_known", holdsOneOf(table.purpose, NOTIFICATION_PURPOSES)),
    check("notification_status_known", holdsOneOf(table.status, NOTIFICATION_STATUSES)),
  ],
);
