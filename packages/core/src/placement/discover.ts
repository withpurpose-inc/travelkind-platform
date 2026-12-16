// What a visitor finds among the published placements (docs/03 §2). Only what is
// live is searched, and only its public answers leave here.
import { publicAnswers, type Form } from "../content";
import { PAGE_SIZE, type Transaction } from "../ports";
import type { PlacementCriteria } from "./criteria";
import { hostNameOf } from "./host-name";
import type { PublicPlacement } from "./read";
import type { PlacementRepository } from "./repository";
import type { Organisations } from "./within";

type Dependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  organisations: Organisations;
}>;

// A placement as the listing shows it: what a card draws from, none of the images.
export type ListedPlacement = Omit<PublicPlacement, "pictures">;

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
    // The form is what says which answers are public. A page past the last is the
    // last: the address may be from before placements were taken down.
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
          items: found.flatMap(({ placement, submission }) =>
            placement.slug
              ? [
                  {
                    number: placement.number,
                    slug: placement.slug,
                    answers: publicAnswers(form, submission.answers),
                    publishedAt: submission.decidedAt,
                    host: hostNameOf(byId.get(placement.organisationId)),
                  },
                ]
              : [],
          ),
          page,
          pages,
          total,
        };
      }),
  };
}
