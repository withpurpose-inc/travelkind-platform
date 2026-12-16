// What every live placement is found by, made again from what each was approved
// with. Run in the release step, so that a change to which fields are public, or
// to the listing, reaches the placements already published.
import type { Form } from "../content";
import type { TransactionContext } from "../ports";
import { listingOf } from "./listing";
import type { PlacementRepository } from "./repository";

// Says how many placements were made again.
export async function reindexListings(
  placements: PlacementRepository,
  context: TransactionContext,
  form: Form,
): Promise<number> {
  const live = await placements.listLive(context);
  for (const { placement, submission } of live) {
    await placements.setListing(context, placement.id, listingOf(form, submission.answers));
  }
  return live.length;
}
