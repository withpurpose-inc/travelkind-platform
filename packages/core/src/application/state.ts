// What an application can be, and what moves it (docs/03 §3). Every status is
// here from the start, so that payment adds moves and no change to the record.
export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "selected",
  "not_selected",
  "declined",
  "withdrawn",
  "committed",
  "paid",
  "cancelled",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

// Paying and cancelling are payment's (M4); no action here leads to either.
export type ApplicationAction =
  "save" | "discard" | "submit" | "select" | "not_select" | "decline" | "withdraw" | "commit";

type Moves = Partial<Record<ApplicationAction, ApplicationStatus>>;

const MOVES: Readonly<Record<ApplicationStatus, Moves>> = {
  // A draft is never withdrawn: it is discarded, and no record of it is kept.
  draft: { save: "draft", discard: "draft", submit: "submitted" },
  submitted: { select: "selected", not_select: "not_selected", withdraw: "withdrawn" },
  selected: { commit: "committed", decline: "declined", withdraw: "withdrawn" },
  not_selected: {},
  declined: {},
  withdrawn: {},
  committed: {},
  paid: {},
  cancelled: {},
};

// The status after the action: none when it can't be done from this one.
export const statusAfter = (
  status: ApplicationStatus,
  action: ApplicationAction,
): ApplicationStatus | undefined => MOVES[status][action];

// Only a draft is invisible to the Host and to Admin: it has been sent to no one.
export const isSent = (status: ApplicationStatus): boolean => status !== "draft";

// PROVISIONAL (O10): what counts against the limit on applications at once.
export const ACTIVE_STATUSES: ReadonlyArray<ApplicationStatus> = [
  "submitted",
  "selected",
  "committed",
];

// While the Volunteer stays in, the Host may reach them: from selection, until
// they decline or withdraw.
export const CONTACT_SHARED_STATUSES: ReadonlyArray<ApplicationStatus> = [
  "selected",
  "committed",
  "paid",
];
