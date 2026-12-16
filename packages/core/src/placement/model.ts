// A placement a Host offers, and each submission of it (docs/03 §2).
import type { Answers } from "../content";
import type { ImageSnapshot } from "../media";
import type { PlacementListing } from "./listing";
import type { PlacementStatus } from "./state";

export const PLACEMENT_DECISIONS = ["changes_requested", "approved"] as const;

export type PlacementDecision = (typeof PLACEMENT_DECISIONS)[number];

export type Placement = Readonly<{
  id: string;
  // Moves on each change, so that a change based on an older one is refused.
  version: number;
  organisationId: string;
  // Counts up across every placement: what its reference is made from.
  number: number;
  status: PlacementStatus;
  // Every answer on the placement form, by field key. Never logged.
  answers: Answers;
  // The version of the form as it was at the latest save.
  formVersion: number;
  // The latest submission: none while it has never been submitted.
  currentSubmissionId?: string;
  // The approved submission that the public sees.
  publishedSubmissionId?: string;
  // Its public address, fixed when it is first published.
  slug?: string;
  updatedAt: Date;
}>;

export type PlacementChange = Partial<
  Pick<
    Placement,
    "status" | "answers" | "formVersion" | "currentSubmissionId" | "publishedSubmissionId" | "slug"
  > & {
    // What the public can search the published submission by: set with it.
    listing: PlacementListing;
  }
>;

// What an Admin writes about a submission.
export type Review = Readonly<{
  messageToHost?: string;
  // Only Admin ever sees this.
  internalNote?: string;
}>;

export type Verdict = Readonly<{ decision: PlacementDecision; decidedBy: string }>;

// The answers as they were submitted, which never change afterwards, and what
// came of them.
export type SubmissionDraft = Readonly<{
  placementId: string;
  submittedBy: string;
  answers: Answers;
  formVersion: number;
  // The images it was sent with, as they were.
  images: ReadonlyArray<ImageSnapshot>;
}>;

export type PlacementSubmission = SubmissionDraft &
  Review &
  Partial<Verdict> &
  Readonly<{ id: string; submittedAt: Date; decidedAt?: Date }>;
