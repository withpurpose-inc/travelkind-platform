// The wording of saving a placement. The names are the wireframe's (D02, D03);
// bracketed text is a placeholder.
import { pagerWords } from "@/features/site/copy";

export const savedCopy = {
  save: "Save placement",
  remove: "Remove saved placement",
  saving: "[Saving]",
  removing: "[Removing]",
  // Beside what was just saved, before the way to the list.
  saved: "[Saved. Find it in your]",
  list: "Volunteer dashboard",
  section: "Saved placements",
  none: "[No saved placements yet. Saving does not submit an application.]",
  gone: "[This placement is no longer published.]",
  pager: { label: "[Pages of saved placements]", ...pagerWords },
} as const;
