// Placements a Volunteer has bookmarked (docs/03 §3): the pair and nothing else.
import { index, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { user } from "./identity";
import { placement } from "./placement";

export const savedPlacement = pgTable(
  "saved_placement",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    placementId: uuid("placement_id")
      .notNull()
      // A bookmark is of no use without what it marks.
      .references(() => placement.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.placementId] }),
    // A person's list is read the latest first.
    index("saved_placement_by_user").on(table.userId, table.createdAt),
  ],
);
