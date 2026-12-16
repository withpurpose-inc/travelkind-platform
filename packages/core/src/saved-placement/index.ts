// Placements a Volunteer has bookmarked.
export { maySavePlacements } from "./policy";
export type { Bookmark, SavedPlacementRepository } from "./repository";
export {
  savedPlacements,
  type UnsaveResult,
  type SavedEntry,
  type BookmarkResult,
} from "./use-cases";
