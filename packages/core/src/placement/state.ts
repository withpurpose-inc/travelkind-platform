// What a placement can be, and what moves it (docs/03 §2).
export const PLACEMENT_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "changes_requested",
  "published",
  "archived",
] as const;

export type PlacementStatus = (typeof PLACEMENT_STATUSES)[number];

export type PlacementAction =
  "save" | "submit" | "save_review_note" | "request_changes" | "publish" | "archive";

type Moves = Partial<Record<PlacementAction, PlacementStatus>>;

const AWAITING_REVIEW: Moves = {
  save_review_note: "under_review",
  request_changes: "changes_requested",
  publish: "published",
};

const MOVES: Readonly<Record<PlacementStatus, Moves>> = {
  draft: { save: "draft", submit: "submitted" },
  submitted: AWAITING_REVIEW,
  under_review: AWAITING_REVIEW,
  // Never back to draft.
  changes_requested: { save: "changes_requested", submit: "submitted" },
  published: { archive: "archived" },
  archived: {},
};

// The status after the action: none when it can't be done from this one.
export const statusAfter = (
  status: PlacementStatus,
  action: PlacementAction,
): PlacementStatus | undefined => MOVES[status][action];

// What the review queue holds: everything but drafts, which stay with the Host.
export const QUEUED_STATUSES: ReadonlyArray<PlacementStatus> = PLACEMENT_STATUSES.filter(
  (status) => status !== "draft",
);
