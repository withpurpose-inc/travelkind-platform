// What a Volunteer reads of their own applications (docs/03 §3): what they wrote,
// what they applied to, the fee, and what they can still do about each.
import { currentForm, publicAnswers, type Answers } from "../content";
import { isPayable, type FeeOffer, type FeeQuote, type FeeQuotes } from "../fee";
import type { Actor } from "../identity";
import type { PlacementRepository } from "../placement";
import { pageQuery, toPage, type Page, type TransactionContext } from "../ports";
import type { Application } from "./model";
import { questionAnswered } from "./question";
import { reading, type ReadingDependencies, type Which } from "./reading";
import { statusAfter, type ApplicationAction } from "./state";
import { asVolunteer } from "./within";

type Dependencies = ReadingDependencies &
  Readonly<{
    placements: Pick<PlacementRepository, "findLive" | "findSubmission">;
    fees: FeeQuotes;
    // Left out, the time it is.
    now?: () => Date;
  }>;

// The placement applied to: the public answers of the version applied to, and its
// page's address while it is still published.
export type AppliedTo = Readonly<{ answers: Answers; slug?: string }>;

export type MyListed = Readonly<{ application: Application; placement: AppliedTo }>;

export type MyApplication = MyListed &
  Readonly<{
    // The Host's own question, as it was when this was answered.
    question?: string;
    // The fee they would be quoted, while there is something to commit to.
    offer?: FeeOffer;
    // What they were quoted when they committed, and whether it is due.
    fee?: Readonly<{ quote: FeeQuote; payable: boolean }>;
    may: Readonly<{ commit: boolean; decline: boolean; withdraw: boolean; discard: boolean }>;
  }>;

export function readMine(dependencies: Dependencies) {
  const { applications, placements, fees, now = () => new Date() } = dependencies;
  const { asking, find, count } = reading(dependencies);
  const volunteer = (_: TransactionContext, actor: Actor) => asVolunteer(actor);

  const appliedTo = async (
    context: TransactionContext,
    { placementId, placementSubmissionId }: Application,
  ): Promise<AppliedTo> => {
    const submission = await placements.findSubmission(context, placementSubmissionId);
    const live = await placements.findLive(context, placementId);
    const form = currentForm("placement");
    return {
      answers: submission ? publicAnswers(form, submission.answers) : {},
      slug: live?.placement.slug,
    };
  };

  const detailOf = async (
    context: TransactionContext,
    application: Application,
  ): Promise<MyApplication> => {
    const at = now();
    const allows = (action: ApplicationAction) =>
      statusAfter(application.status, action) !== undefined;
    const placement = await appliedTo(context, application);
    const committable = allows("commit") && placement.slug !== undefined;
    const offer = committable ? await fees.offered(context, at) : undefined;
    const quote = await fees.quoted(context, application.id);
    return {
      application,
      placement,
      question: await questionAnswered(placements, context, application),
      offer,
      fee: quote && { quote, payable: isPayable(quote, at) },
      may: {
        commit: offer !== undefined,
        decline: allows("decline"),
        withdraw: allows("withdraw"),
        discard: allows("discard"),
      },
    };
  };

  return {
    mine: (actor: Actor | undefined, id: string) =>
      asking<MyApplication | undefined>(actor, volunteer, async (context, within) => {
        const application = await find(context, within, id);
        return application && detailOf(context, application);
      }),
    myApplications: (actor: Actor | undefined, page: number, which: Which = {}) =>
      asking<Page<MyListed>>(actor, volunteer, async (context, { scope }) => {
        const rows = await applications.list(context, scope, { ...which, ...pageQuery(page) });
        const { items, ...paged } = toPage(rows, page);
        const listed: MyListed[] = [];
        for (const application of items) {
          listed.push({ application, placement: await appliedTo(context, application) });
        }
        return { ...paged, items: listed };
      }),
    countMine: (actor: Actor | undefined) => count(actor, volunteer),
  };
}
