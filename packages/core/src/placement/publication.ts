// Approving a submission and publishing it: two steps, taken together in the
// MVP so that they can be parted later (O17).
import { sharedKeys, type ImageSnapshot } from "../media";
import { ObjectExistsError, type ObjectStorage } from "../ports";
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

// The files of the images it was sent with go where a visitor can reach them.
// One already there is the same file (an organisation's logo is on each of its
// placements), and is left as it is.
export async function sharePublicly(
  storage: ObjectStorage | undefined,
  images: ReadonlyArray<ImageSnapshot>,
): Promise<void> {
  if (images.length === 0) return;
  // Images are only taken in where there is storage, so this is a setting lost.
  if (!storage) throw new Error("Images cannot be published without storage");
  for (const key of images.flatMap(sharedKeys)) {
    try {
      await storage.copyToPublic(key);
    } catch (error) {
      if (!(error instanceof ObjectExistsError)) throw error;
    }
  }
}
