// Taking back the public copies nobody is shown any more: of images a revision
// replaced, and of a placement taken down. The private files stay, so publishing
// again copies them anew.
import { sharedKeys } from "../media";
import type { ObjectStorage, Transaction } from "../ports";
import type { PlacementRepository, PlacementScope } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  storage?: ObjectStorage;
}>;

const EVERY: PlacementScope = { kind: "admin" };

// Judged from the placement as it now is, so it can be run any number of times.
export async function unsharePublicly(
  { transaction, placements, storage }: Dependencies,
  placementId: string,
): Promise<void> {
  await transaction.run(async (context) => {
    const placement = await placements.find(context, EVERY, placementId);
    if (!placement) return;
    // Held until the deleting is done: an approval in the same organisation
    // cannot be copying a file that is being taken away.
    await placements.lockPublicImages(context, placement.organisationId);
    const sent = await placements.submissionsOf(context, EVERY, placementId);
    const live = await placements.liveImages(context, placement.organisationId);
    const shown = new Set(live.flatMap(sharedKeys));
    const retired = new Set(
      sent
        .flatMap(({ images }) => images)
        .flatMap(sharedKeys)
        .filter((key) => !shown.has(key)),
    );
    if (retired.size === 0) return;
    if (!storage) throw new Error("Public images cannot be removed without storage");
    for (const key of retired) await storage.deletePublic(key);
  });
}
