// Coming to a placement by its address, as one who might apply: whether they may,
// and the application they have to it already.
import type { Actor } from "../identity";
import { isSlug, type PlacementRepository, type PublishedPlacement } from "../placement";
import type { TransactionContext } from "../ports";
import type { Application } from "./model";
import type { ApplicationRepository } from "./repository";
import { asVolunteer, isOwnPlacement, type Organisations } from "./within";

export type ApproachDependencies = Readonly<{
  applications: Pick<ApplicationRepository, "list">;
  organisations: Organisations;
  placements: Pick<PlacementRepository, "findPublished">;
}>;

export type Approach =
  | (PublishedPlacement & Readonly<{ outcome: "open"; existing?: Application }>)
  // No placement of that address is published.
  | Readonly<{ outcome: "unavailable" }>
  // The placement is their own organisation's.
  | Readonly<{ outcome: "own_placement" }>
  | Readonly<{ outcome: "denied" }>;

export async function approachPlacement(
  { applications, organisations, placements }: ApproachDependencies,
  context: TransactionContext,
  actor: Actor,
  slug: string,
): Promise<Approach> {
  const within = asVolunteer(actor);
  if (!within) return { outcome: "denied" };
  const found = isSlug(slug) ? await placements.findPublished(context, slug) : undefined;
  if (!found) return { outcome: "unavailable" };
  const { placement } = found;
  if (await isOwnPlacement(organisations, context, actor, placement.organisationId)) {
    return { outcome: "own_placement" };
  }
  const [existing] = await applications.list(context, within.scope, {
    placementId: placement.id,
    limit: 1,
    offset: 0,
  });
  return { outcome: "open", ...found, existing };
}
