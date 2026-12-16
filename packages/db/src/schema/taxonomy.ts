// The lists of terms Admin keeps, such as the expertise areas (docs/03 §4). A
// term is retired, not removed, so that the answers that chose it still read;
// each change is kept in the content history.
import { TAXONOMY_KINDS } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text, unique } from "drizzle-orm/pg-core";
import { changeable, holdsOneOf } from "./columns";

export const taxonomyTerm = pgTable(
  "taxonomy_term",
  {
    ...changeable(),
    kind: text("kind", { enum: TAXONOMY_KINDS }).notNull(),
    // Saved in the answers, and never changed or used again.
    key: text("key").notNull(),
    label: text("label").notNull(),
    retired: boolean("retired").notNull().default(false),
  },
  (table) => [
    unique("taxonomy_term_key_once").on(table.kind, table.key),
    check("taxonomy_term_kind_known", holdsOneOf(table.kind, TAXONOMY_KINDS)),
    check("taxonomy_term_label_not_blank", sql`btrim(${table.label}) <> ''`),
  ],
);
