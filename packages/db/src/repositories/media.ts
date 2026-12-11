// The images Hosts give (docs/03 §2).
import type { Logo, Media, MediaRepository, Photo } from "@travelkind/core";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { placementMedia } from "../schema/media";
import { placementSubmission } from "../schema/placement";
import { sessionOf } from "../transaction";

type Row = typeof placementMedia.$inferSelect;

const common = (row: Row) => ({
  id: row.id,
  organisationId: row.organisationId,
  contentType: row.contentType,
  width: row.width,
  height: row.height,
  altText: row.altText,
  uploadedBy: row.uploadedBy,
  createdAt: row.createdAt,
});

// The table's checks say a photo has a place and a logo has none.
const toLogo = (row: Row): Logo => ({ ...common(row), kind: "logo" });
const toPhoto = (row: Row): Photo => ({
  ...common(row),
  kind: "photo",
  placementId: row.placementId as string,
  slot: row.slot as Photo["slot"],
});
const toMedia = (row: Row): Media => (row.kind === "logo" ? toLogo(row) : toPhoto(row));

export const createMediaRepository = (): MediaRepository => ({
  async add(context, draft) {
    const [row] = await sessionOf(context)
      .insert(placementMedia)
      .values({
        ...draft,
        placementId: draft.kind === "photo" ? draft.placementId : null,
        slot: draft.kind === "photo" ? draft.slot : null,
      })
      .returning();
    return toMedia(row);
  },
  async find(context, organisationId, id) {
    const [row] = await sessionOf(context)
      .select()
      .from(placementMedia)
      .where(and(eq(placementMedia.id, id), eq(placementMedia.organisationId, organisationId)));
    return row && toMedia(row);
  },
  async logoOf(context, organisationId) {
    const [row] = await sessionOf(context)
      .select()
      .from(placementMedia)
      .where(
        and(eq(placementMedia.organisationId, organisationId), eq(placementMedia.kind, "logo")),
      );
    return row && toLogo(row);
  },
  async photosOf(context, placementId) {
    const rows = await sessionOf(context)
      .select()
      .from(placementMedia)
      .where(eq(placementMedia.placementId, placementId))
      .orderBy(asc(placementMedia.slot));
    return rows.map(toPhoto);
  },
  async describe(context, id, altText) {
    await sessionOf(context)
      .update(placementMedia)
      .set({ altText })
      .where(eq(placementMedia.id, id));
  },
  async inUse(context, ids) {
    if (ids.length === 0) return new Set();
    const session = sessionOf(context);
    const recorded = await session
      .select({ id: placementMedia.id })
      .from(placementMedia)
      .where(inArray(placementMedia.id, [...ids]));
    // A submission keeps what its images said, apart from their records.
    const snapshotted = await session
      .selectDistinct({ id: sql<string>`image.value->>'id'` })
      .from(placementSubmission)
      .innerJoin(sql`jsonb_array_elements(${placementSubmission.images}) AS image`, sql`true`)
      .where(inArray(sql`image.value->>'id'`, [...ids]));
    return new Set([...recorded, ...snapshotted].map(({ id }) => id));
  },
  async remove(context, id) {
    await sessionOf(context).delete(placementMedia).where(eq(placementMedia.id, id));
  },
});
