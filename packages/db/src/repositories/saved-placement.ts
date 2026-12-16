// Bookmarks of placements (docs/03 §3). The placement is read only for what a
// bookmark is told apart by.
import type { SavedPlacementRepository } from "@travelkind/core";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { placement } from "../schema/placement";
import { savedPlacement } from "../schema/saved-placement";
import { sessionOf, type Session } from "../transaction";

const of = (userId: string) => eq(savedPlacement.userId, userId);

// A person's bookmarks with the placement each marks. Only one that was published
// has an address, and only such a one can have been saved.
const marked = (session: Session) =>
  session
    .select({ number: placement.number, slug: placement.slug })
    .from(savedPlacement)
    .innerJoin(placement, eq(placement.id, savedPlacement.placementId));

export const createSavedPlacementRepository = (): SavedPlacementRepository => ({
  async add(context, userId, placementId) {
    await sessionOf(context)
      .insert(savedPlacement)
      .values({ userId, placementId })
      .onConflictDoNothing();
  },
  async remove(context, userId, slug) {
    const session = sessionOf(context);
    const named = session
      .select({ id: placement.id })
      .from(placement)
      .where(eq(placement.slug, slug));
    await session
      .delete(savedPlacement)
      .where(and(of(userId), inArray(savedPlacement.placementId, named)));
  },
  async list(context, userId, { limit, offset }) {
    const rows = await marked(sessionOf(context))
      .where(of(userId))
      // The number settles those saved at the same moment.
      .orderBy(desc(savedPlacement.createdAt), desc(placement.number))
      .limit(limit)
      .offset(offset);
    return rows.map(({ number, slug }) => ({ number, slug: slug! }));
  },
  async count(context, userId) {
    const [{ held }] = await sessionOf(context)
      .select({ held: count() })
      .from(savedPlacement)
      .where(of(userId));
    return held;
  },
  async savedAmong(context, userId, slugs) {
    const rows = await marked(sessionOf(context)).where(
      and(of(userId), inArray(placement.slug, [...slugs])),
    );
    return rows.map(({ slug }) => slug!);
  },
});
