// What a Host reads of the applications to their placements (docs/04): each from
// the moment it was sent, and the Volunteer's contact details only once they are
// selected.
import type { Actor } from "../identity";
import type { Placement, PlacementRepository } from "../placement";
import type { TransactionContext } from "../ports";
import type { Application } from "./model";
import { mayDecide, mayReadCandidates } from "./policy";
import { questionAnswered } from "./question";
import { reading, type Contact, type ReadingDependencies, type Which } from "./reading";
import type { ApplicationCounts } from "./repository";
import { CONTACT_SHARED_STATUSES, statusAfter } from "./state";
import { asHost, type HostWithin, type Organisations } from "./within";

type Dependencies = ReadingDependencies &
  Readonly<{
    organisations: Organisations;
    placements: Pick<PlacementRepository, "find" | "findSubmission">;
  }>;

export type Candidate = Readonly<{
  application: Application;
  // The placement applied to, as its Host holds it.
  placement: Placement;
  // The Host's own question, as it was when this was answered.
  question?: string;
  // Here only from selection.
  contact?: Contact;
  // Whether this person may select or not select, as it now stands.
  mayDecide: boolean;
}>;

// The applications to one placement, in brief: how many there are by status, and
// the latest of them.
export type CandidateGroup = Readonly<{
  placement: Placement;
  counts: ApplicationCounts;
  latest: ReadonlyArray<Application>;
}>;

// Those waiting on the Host come first, then by the placement's own number.
const byWaiting = (first: CandidateGroup, second: CandidateGroup) =>
  (second.counts.submitted ?? 0) - (first.counts.submitted ?? 0) ||
  first.placement.number - second.placement.number;

export function readCandidates(dependencies: Dependencies) {
  const { applications, organisations, placements } = dependencies;
  const { asking, find, list, count, contactOf } = reading(dependencies);

  const asReader = (context: TransactionContext, actor: Actor) =>
    asHost(organisations, context, actor, mayReadCandidates);

  return {
    candidate: (actor: Actor | undefined, id: string) =>
      asking<Candidate | undefined, HostWithin>(actor, asReader, async (context, within, who) => {
        const application = await find(context, within, id);
        if (!application) return undefined;
        const placement = await placements.find(context, within.scope, application.placementId);
        if (!placement) return undefined;
        const shared = CONTACT_SHARED_STATUSES.includes(application.status);
        return {
          application,
          placement,
          question: await questionAnswered(placements, context, application),
          contact: shared ? await contactOf(context, application) : undefined,
          mayDecide:
            mayDecide(who, within.organisation) &&
            statusAfter(application.status, "select") !== undefined,
        };
      }),
    candidateGroups: (actor: Actor | undefined, shown: number) =>
      asking<ReadonlyArray<CandidateGroup>, HostWithin>(
        actor,
        asReader,
        async (context, { scope }) => {
          const groups: CandidateGroup[] = [];
          for (const { placementId, counts } of await applications.countByPlacement(
            context,
            scope,
          )) {
            const placement = await placements.find(context, scope, placementId);
            if (!placement) continue;
            const latest = await applications.list(context, scope, {
              placementId,
              limit: shown,
              offset: 0,
            });
            groups.push({ placement, counts, latest });
          }
          return groups.sort(byWaiting);
        },
      ),
    listCandidates: (actor: Actor | undefined, page: number, which?: Which) =>
      list(actor, asReader, page, which),
    countCandidates: (actor: Actor | undefined) => count(actor, asReader),
  };
}
