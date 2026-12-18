// What Admin reads (docs/04): every application that was sent, in a list that can
// be narrowed, and each one whole with the notes, which come only here.
import type { Placement, PlacementRepository } from "../placement";
import { pageQuery, toPage, type Page, type TransactionContext } from "../ports";
import type { Actor, User } from "../identity";
import { whichOf, type OverviewCriteria } from "./criteria";
import type { Application, SupportNote } from "./model";
import { questionAnswered } from "./question";
import { reading, type Contact, type ReadingDependencies } from "./reading";
import { asAdmin, type AdminWithin } from "./within";

type Dependencies = ReadingDependencies &
  Readonly<{ placements: Pick<PlacementRepository, "findMany" | "findSubmission"> }>;

export type ListedApplication = Readonly<{ application: Application; placement: Placement }>;

export type Overview = Readonly<{
  page: Page<ListedApplication>;
  // Every placement with an application that was sent: what the list can be
  // narrowed to.
  placements: ReadonlyArray<Placement>;
}>;

export type SignedNote = SupportNote & Readonly<{ by?: string }>;

export type ReviewedApplication = Readonly<{
  application: Application;
  placement: Placement;
  // The Host's own question, as it was when this was answered.
  question?: string;
  contact?: Contact;
  // The latest first.
  notes: ReadonlyArray<SignedNote>;
}>;

const nameOrEmail = ({ name, email }: User) => name ?? email;

export function readForAdmin(dependencies: Dependencies) {
  const { applications, placements, users } = dependencies;
  const { asking, find, contactOf, count } = reading(dependencies);
  const admin = (_: TransactionContext, actor: Actor) => asAdmin(actor);

  const signed = async (
    context: TransactionContext,
    notes: ReadonlyArray<SupportNote>,
  ): Promise<ReadonlyArray<SignedNote>> => {
    const signing: SignedNote[] = [];
    for (const note of notes) {
      const author = await users.find(context, note.adminUserId);
      signing.push({ ...note, by: author && nameOrEmail(author) });
    }
    return signing;
  };

  return {
    forReview: (actor: Actor | undefined, id: string) =>
      asking<ReviewedApplication | undefined, AdminWithin>(
        actor,
        admin,
        async (context, within) => {
          const application = await find(context, within, id);
          if (!application) return undefined;
          const [placement] = await placements.findMany(context, within.scope, [
            application.placementId,
          ]);
          if (!placement) return undefined;
          return {
            application,
            placement,
            question: await questionAnswered(placements, context, application),
            contact: await contactOf(context, application),
            notes: await signed(
              context,
              await applications.notesOf(context, within.scope, application.id),
            ),
          };
        },
      ),
    overview: (actor: Actor | undefined, page: number, criteria: OverviewCriteria = {}) =>
      asking<Overview, AdminWithin>(actor, admin, async (context, { scope }) => {
        const rows = await applications.list(context, scope, {
          ...whichOf(criteria),
          ...pageQuery(page),
        });
        const tallies = await applications.countByPlacement(context, scope);
        // Every row's placement is among these: they are all that have any.
        const held = await placements.findMany(
          context,
          scope,
          tallies.map(({ placementId }) => placementId),
        );
        const byId = new Map(held.map((placement) => [placement.id, placement]));
        const found = toPage(rows, page);
        const items = found.items.flatMap((application) => {
          const placement = byId.get(application.placementId);
          return placement ? [{ application, placement }] : [];
        });
        return {
          page: { ...found, items },
          placements: [...held].sort((a, b) => a.number - b.number),
        };
      }),
    countOverview: (actor: Actor | undefined) => count(actor, admin),
  };
}
