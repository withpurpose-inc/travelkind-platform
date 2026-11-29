// Who a person is and what they can do. The app owns this, whichever auth
// provider signs them in (ADR-03).
import { ROLES } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { changeable, createdAt, holdsOneOf, moment } from "./columns";

export const user = pgTable(
  "user",
  {
    ...changeable(),
    email: text("email").notNull().unique(),
    emailVerifiedAt: moment("email_verified_at"),
    // Empty at sign-up. Filled from the profile or the first application.
    name: text("name"),
  },
  // One spelling per address, so that the unique constraint means one account:
  // lower case, and only visible ASCII characters ("!" to "~"), which is what
  // the email port sends to.
  (table) => [
    check(
      "user_email_normalised",
      sql`${table.email} = lower(${table.email}) AND ${table.email} ~ '^[!-~]+$'`,
    ),
  ],
);

// Links a user to the auth provider's own record of them.
export const authIdentity = pgTable(
  "auth_identity",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    provider: text("provider").notNull(),
    subject: text("subject").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.subject] }),
    index("auth_identity_user_id").on(table.userId),
  ],
);

export const userRole = pgTable(
  "user_role",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    role: text("role", { enum: ROLES }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.role] }),
    check("user_role_known", holdsOneOf(table.role, ROLES)),
  ],
);
