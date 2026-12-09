// The images a placement has now, as a submission would keep them.
import { snapshotOf, type ImageSnapshot, type MediaRepository } from "../media";
import type { TransactionContext } from "../ports";
import type { Placement } from "./model";

export async function imagesOf(
  media: MediaRepository,
  context: TransactionContext,
  { id, organisationId }: Pick<Placement, "id" | "organisationId">,
): Promise<ReadonlyArray<ImageSnapshot>> {
  return snapshotOf(await media.logoOf(context, organisationId), await media.photosOf(context, id));
}
