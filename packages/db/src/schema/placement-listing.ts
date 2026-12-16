// What a published placement is found by (docs/03 §2): made by core from the
// public answers alone when a placement is published, and kept beside it. It can
// be made again at any time, so nothing here is the only copy of anything.
import { sql } from "drizzle-orm";
import { customType, index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { moment } from "./columns";
import { placement } from "./placement";

// Postgres's own type for words made ready to search.
const searchVector = customType<{ data: string }>({ dataType: () => "tsvector" });

// The language that keywords are stemmed in, so that "record" finds "records".
// The content is English, as the sign-in and the forms are.
export const SEARCH_LANGUAGE = "english";
export const SEARCH_CONFIG = sql.raw(`'${SEARCH_LANGUAGE}'::regconfig`);

export const placementListing = pgTable(
  "placement_listing",
  {
    placementId: uuid("placement_id")
      .primaryKey()
      // Derived, so it goes with the placement it is made from.
      .references(() => placement.id, { onDelete: "cascade" }),
    // Every public answer typed in words.
    text: text("text").notNull(),
    mode: text("mode"),
    location: text("location"),
    expertise: text("expertise")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    updatedAt: moment("updated_at").notNull().defaultNow(),
    search: searchVector("search").generatedAlwaysAs(
      sql`to_tsvector('${sql.raw(SEARCH_LANGUAGE)}', "text")`,
    ),
  },
  (table) => [
    index("placement_listing_search").using("gin", table.search),
    index("placement_listing_expertise").using("gin", table.expertise),
    index("placement_listing_mode").on(table.mode),
  ],
);
