// What a visitor finds among the published placements (docs/03 §2). Only what is
// live is searched, and only its public answers leave here.
import type { Form } from "../content";
import { PAGE_SIZE, type Transaction } from "../ports";
import type { PlacementCriteria } from "./criteria";
import { publicView, type ListedPlacement } from "./public-view";
import type { PlacementRepository } from "./repository";
import type { Organisations } from "./within";

type Dependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  organisations: Organisations;
}>;

export type ListingPage = Readonly<{
  items: ReadonlyArray<ListedPlacement>;
  // From 1, and no more than `pages`.
  page: number;
  pages: number;
  // How many match, over every page.
  total: number;
}>;

export function discoverPlacements({ transaction, placements, organisations }: Dependencies) {
  return {
    // A page past the last is the last: the address may be from before placements
    // were taken down.
    search: (criteria: PlacementCriteria, form: Form): Promise<ListingPage> =>
      transaction.run(async (context) => {
        const total = await placements.countPublished(context, criteria);
        const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        const page = Math.min(criteria.page, pages);
        const found = await placements.searchPublished(context, criteria, {
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        });
        const hosts = await organisations.findMany(context, [
          ...new Set(found.map(({ placement }) => placement.organisationId)),
        ]);
        const byId = new Map(hosts.map((host) => [host.id, host]));
        return {
          items: found.flatMap(
            (one) => publicView(form, one, byId.get(one.placement.organisationId)) ?? [],
          ),
          page,
          pages,
          total,
        };
      }),
  };
}
