// The images Hosts give: an organisation's logo and a placement's photos
// (docs/03 §2). A row exists only once its file was checked and made into its
// sizes, so there is no "pending" row.
import { ALT_TEXT_MAX_LENGTH, MEDIA_KINDS, MEDIA_TYPES, PHOTO_SLOTS } from "@travelkind/core";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  integer,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, holdsOneOf, id } from "./columns";
import { user } from "./identity";
import { organisation } from "./organisation";
import { placement } from "./placement";

export const placementMedia = pgTable(
  "placement_media",
  {
    id: id(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    // Nothing for a logo, which belongs to the organisation.
    placementId: uuid("placement_id"),
    kind: text("kind", { enum: MEDIA_KINDS }).notNull(),
    // Which of a placement's photos: nothing for a logo.
    slot: integer("slot"),
    contentType: text("content_type", {
      enum: Object.keys(MEDIA_TYPES) as [
        keyof typeof MEDIA_TYPES,
        ...Array<keyof typeof MEDIA_TYPES>,
      ],
    }).notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    altText: text("alt_text").notNull(),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => user.id),
    createdAt: createdAt(),
  },
  (table) => [
    check("placement_media_kind_known", holdsOneOf(table.kind, MEDIA_KINDS)),
    check("placement_media_type_known", holdsOneOf(table.contentType, Object.keys(MEDIA_TYPES))),
    // A logo has no place of its own, and a photo has one of the places there are.
    check(
      "placement_media_placed_as_its_kind",
      sql`(${table.kind} = 'logo' AND ${table.placementId} IS NULL AND ${table.slot} IS NULL)
        OR (${table.kind} = 'photo' AND ${table.placementId} IS NOT NULL
          AND ${table.slot} IS NOT NULL
          AND ${table.slot} in (${sql.raw(PHOTO_SLOTS.join(", "))}))`,
    ),
    check("placement_media_sized", sql`${table.width} > 0 AND ${table.height} > 0`),
    check(
      "placement_media_described",
      sql`length(btrim(${table.altText})) BETWEEN 1 AND ${sql.raw(String(ALT_TEXT_MAX_LENGTH))}`,
    ),
    // One photo to a place, and one logo to an organisation.
    unique("placement_media_one_photo_per_slot").on(table.placementId, table.slot),
    uniqueIndex("placement_media_one_logo")
      .on(table.organisationId)
      .where(sql`${table.kind} = 'logo'`),
    // A photo is of a placement of the same organisation.
    foreignKey({
      name: "placement_media_placement_own",
      columns: [table.placementId, table.organisationId],
      foreignColumns: [placement.id, placement.organisationId],
    }),
  ],
);
