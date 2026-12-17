// What waits on a Host.
import type { CandidateGroup } from "@travelkind/core";

// How many wait on the Host, and across how many of their placements.
export function waitingOf(groups: ReadonlyArray<CandidateGroup>) {
  const each = groups.map(({ counts }) => counts.submitted ?? 0);
  return {
    count: each.reduce((sum, waiting) => sum + waiting, 0),
    placements: each.filter(Boolean).length,
  };
}
