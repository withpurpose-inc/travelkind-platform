// What the numbers of applications add up to.
import type { ApplicationCounts, CandidateGroup } from "@travelkind/core";

export const totalOf = (counts: ApplicationCounts) =>
  Object.values(counts).reduce((sum, held) => sum + held, 0);

// How many wait on the Host, and across how many of their placements.
export function waitingOf(groups: ReadonlyArray<CandidateGroup>) {
  const each = groups.map(({ counts }) => counts.submitted ?? 0);
  return {
    count: each.reduce((sum, waiting) => sum + waiting, 0),
    placements: each.filter(Boolean).length,
  };
}
