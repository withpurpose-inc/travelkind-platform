// What TravelKind asks of a Volunteer who commits, as an Admin set it
// (docs/03 §3). Rows are only ever added: triggers in a migration refuse
// statements that change or remove them.
import { CURRENCIES, MAX_DAYS_AFTER_COMMITMENT, MAX_MINOR_UNITS } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, holdsOneOf, id, moment } from "./columns";
import { user } from "./identity";

export const feeSetting = pgTable(
  "fee_setting",
  {
    id: id(),
    // Hundredths of the currency: all three have them.
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull(),
    daysAfterCommitment: integer("days_after_commitment").notNull(),
    // From when it is the one asked.
    effectiveFrom: moment("effective_from").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "fee_setting_amount_allowed",
      sql`${table.amountMinor} > 0 AND ${table.amountMinor} <= ${sql.raw(String(MAX_MINOR_UNITS))}`,
    ),
    check("fee_setting_currency_known", holdsOneOf(table.currency, CURRENCIES)),
    check(
      "fee_setting_days_allowed",
      sql`${table.daysAfterCommitment} BETWEEN 0 AND ${sql.raw(String(MAX_DAYS_AFTER_COMMITMENT))}`,
    ),
    // The one asked is found by the latest to have taken effect.
    index("fee_setting_effective_from_idx").on(table.effectiveFrom, table.createdAt),
  ],
);
