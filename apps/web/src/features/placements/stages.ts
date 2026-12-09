// Where a placement is on its way to being published: the stages it passes, and
// the one it is at. Changes asked for send it back to the first.
import type { PlacementStatus } from "@travelkind/core";
import type { Step } from "@/ui/steps";
import { placementsCopy } from "./copy";

const AT: Readonly<Record<PlacementStatus, number | undefined>> = {
  draft: 0,
  changes_requested: 0,
  submitted: 1,
  under_review: 2,
  published: 3,
  // Off the way: it was published and no longer is.
  archived: undefined,
};

// Nothing for an archived placement, which is at none of them.
export function stagesOf(status: PlacementStatus): ReadonlyArray<Step> | undefined {
  const at = AT[status];
  if (at === undefined) return undefined;
  const { steps } = placementsCopy.progress;
  return steps.map((title, place) => ({
    title,
    // The last stage is reached, not left.
    state:
      place < at || (place === at && place === steps.length - 1)
        ? "done"
        : place === at
          ? "current"
          : "upcoming",
  }));
}
