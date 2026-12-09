// The one thing to do with a placement, which its status decides: carry on where
// it can still change, and look at what was sent where it can't.
import { statusAfter, type PlacementStatus } from "@travelkind/core";
import { placementEditAt, placementPreviewAt } from "@/features/site/routes";
import { placementsCopy } from "./copy";

const { actions } = placementsCopy;

const LOOKS: Readonly<Record<PlacementStatus, string>> = {
  draft: actions.continue,
  changes_requested: actions.revise,
  submitted: actions.viewSubmitted,
  under_review: actions.viewSubmitted,
  published: actions.view,
  archived: actions.view,
};

export const mainActionOf = (id: string, status: PlacementStatus) => ({
  label: LOOKS[status],
  href: statusAfter(status, "save") ? placementEditAt(id) : placementPreviewAt(id),
});
