// Invitations to be an Admin (docs/02, ADR-03).
import { INVITATION_STATUSES } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { check, index, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt, holdsOneOf, id, isKeptAddress, moment } from "./columns";
import { user } from "./identity";

export const adminInvitation = pgTable(
  "admin_invitation",
  {
    id: id(),
    email: text("email").notNull(),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => user.id),
    createdAt: createdAt(),
    // After this it can't be taken up, whatever its status says.
    expiresAt: moment("expires_at").notNull(),
    status: text("status", { enum: INVITATION_STATUSES }).notNull().default("pending"),
    // When it stopped being pending.
    settledAt: moment("settled_at"),
  },
  (table) => [
    check("admin_invitation_status_known", holdsOneOf(table.status, INVITATION_STATUSES)),
    check("admin_invitation_email_normalised", isKeptAddress(table.email)),
    check(
      "admin_invitation_settled_when_not_pending",
      sql`(${table.status} = 'pending') = (${table.settledAt} IS NULL)`,
    ),
    // An address is invited again only once the first invitation is settled.
    uniqueIndex("admin_invitation_one_pending")
      .on(table.email)
      .where(sql`${table.status} = 'pending'`),
    index("admin_invitation_created").on(table.createdAt),
  ],
);
