// What the numbers by status add up to.
import type { PlacementCounts } from "@travelkind/core";

export function totalsOf(counts: PlacementCounts) {
  const of = (...statuses: ReadonlyArray<keyof PlacementCounts>) =>
    statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
  return {
    total: Object.values(counts).reduce((sum, held) => sum + held, 0),
    awaiting: of("submitted", "under_review"),
    published: of("published"),
  };
}
