// Bookmarks kept in memory, beside the placements of the placement tests.
import { savedPlacements, type SavedPlacementRepository } from "../../src";
import { placements } from "../placement/memory";

export function bookmarks() {
  const app = placements();
  // In the order saved, as the database keeps when each was.
  const kept: Array<Readonly<{ userId: string; placementId: string }>> = [];
  const marked = (userId: string) =>
    kept
      .filter((one) => one.userId === userId)
      .map(({ placementId }) => app.saved.get(placementId)!)
      .map(({ number, slug }) => ({ number, slug: slug! }))
      .reverse();
  const at = (userId: string, placementId: string) =>
    kept.findIndex((one) => one.userId === userId && one.placementId === placementId);

  const repository: SavedPlacementRepository = {
    async add(_, userId, placementId) {
      if (at(userId, placementId) < 0) kept.push({ userId, placementId });
    },
    async remove(_, userId, slug) {
      const found = [...app.saved.values()].find((one) => one.slug === slug);
      const index = found ? at(userId, found.id) : -1;
      if (index >= 0) kept.splice(index, 1);
    },
    list: async (_, userId, { limit, offset }) => marked(userId).slice(offset, offset + limit),
    count: async (_, userId) => marked(userId).length,
    savedAmong: async (_, userId, slugs) =>
      marked(userId).flatMap(({ slug }) => (slugs.includes(slug) ? [slug] : [])),
  };
  const bookmarking = savedPlacements({
    transaction: app.transaction,
    placements: app.repository,
    organisations: app.organisations,
    saved: repository,
  });
  return { ...app, bookmarking, kept };
}
