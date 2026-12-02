// Columns and checks that several tables share (docs/03).
import { sql } from "drizzle-orm";
import { integer, timestamp, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

export const moment = (name: string) => timestamp(name, { withTimezone: true });

export const createdAt = () => moment("created_at").notNull().defaultNow();

export const id = () => uuid("id").primaryKey().defaultRandom();

// Every table whose rows change. `version` stops a stale write.
export const changeable = () => ({
  id: id(),
  createdAt: createdAt(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
  version: integer("version").notNull().default(1),
});

// For a check that an address is kept in the one spelling that makes one account
// one address: lower case, and only visible ASCII characters ("!" to "~"), which
// is what the email port sends to.
export const isKeptAddress = (column: AnyPgColumn) =>
  sql`${column} = lower(${column}) AND ${column} ~ '^[!-~]+$'`;

// For a check that a column holds one of the values core lists. The values are
// written into the migration, so a change to a list needs a new migration.
export const holdsOneOf = (column: AnyPgColumn, values: ReadonlyArray<string>) => {
  const list = values.map((value) => `'${value}'`).join(", ");
  return sql`${column} in (${sql.raw(list)})`;
};
