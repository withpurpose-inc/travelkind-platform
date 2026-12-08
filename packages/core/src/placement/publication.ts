// Approving a submission and publishing it: two steps, taken together in the
// MVP so that they can be parted later (O17).
import type { Placement, PlacementChange, PlacementSubmission, Verdict } from "./model";
import { slugFor } from "./reference";

export const approval = (decidedBy: string): Verdict => ({ decision: "approved", decidedBy });

// The approved submission becomes what the public sees. The address stays the
// one first given.
export function publication(placement: Placement, approved: PlacementSubmission): PlacementChange {
  return {
    publishedSubmissionId: approved.id,
    slug: placement.slug ?? slugFor(String(approved.answers.title ?? ""), placement.number),
  };
}
