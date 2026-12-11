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
  | "save"
  | "submit"
  | "save_review_note"
  | "request_changes"
  | "publish"
  | "archive"
  // A Host takes a published placement up again, to change it while the published
  // one stays up.
  | "start_revision";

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
  published: { archive: "archived", start_revision: "draft" },
  archived: {},
};

// A placement the public can read: it has been published and not taken down. It is
// live through a revision too, when its status is that of the revision's loop.
export const isLive = ({
  status,
  publishedSubmissionId,
}: Readonly<{ status: PlacementStatus; publishedSubmissionId?: string }>): boolean =>
  publishedSubmissionId !== undefined && status !== "archived";

// A live placement its Host has taken up again, which stays up while the change
// goes the way a first one does.
export const isBeingRevised = (
  placement: Readonly<{ status: PlacementStatus; publishedSubmissionId?: string }>,
): boolean => isLive(placement) && placement.status !== "published";

// The status after the action: none when it can't be done from this one. A live
// placement can be taken down whatever its revision has reached.
export const statusAfter = (
  status: PlacementStatus,
  action: PlacementAction,
  live = false,
): PlacementStatus | undefined =>
  action === "archive" && live && status !== "archived" ? "archived" : MOVES[status][action];

// What the review queue holds: everything but drafts, which stay with the Host.
export const QUEUED_STATUSES: ReadonlyArray<PlacementStatus> = PLACEMENT_STATUSES.filter(
  (status) => status !== "draft",
);
