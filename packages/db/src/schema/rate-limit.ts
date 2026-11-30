// How many attempts were made lately, for each thing that is rate limited
// (docs/02 §4). A counter, not a record: it carries none of the shared columns.
import { sql } from "drizzle-orm";
import { check, integer, pgTable, text } from "drizzle-orm/pg-core";
import { moment } from "./columns";

export const rateLimit = pgTable(
  "rate_limit",
  {
    key: text("key").primaryKey(),
    windowStartedAt: moment("window_started_at").notNull(),
    attempts: integer("attempts").notNull(),
  },
  (table) => [check("rate_limit_attempts_counted", sql`${table.attempts} > 0`)],
);
