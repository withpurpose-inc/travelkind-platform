// A Volunteer's bookmarks: saving and removing a placement, and reading the list
// (docs/03 §3). A bookmark applies to nothing and tells no one.
import type { Form } from "../content";
import type { Actor } from "../identity";
import { isSlug, publicViews, type ListedPlacement, type PlacementRepository } from "../placement";
import type { OrganisationRepository } from "../organisation";
import {
  pageQuery,
  readWithin,
  toPage,
  type Page,
  type Transaction,
  type TransactionContext,
} from "../ports";
import { maySavePlacements } from "./policy";
import type { SavedPlacementRepository } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  saved: SavedPlacementRepository;
  placements: PlacementRepository;
  organisations: Pick<OrganisationRepository, "findMany">;
}>;

export type SavedEntry = Readonly<{
  number: number;
  slug: string;
  // None once it is no longer published: nothing of it is shown then.
  placement?: ListedPlacement;
}>;

export type BookmarkResult = Readonly<{ outcome: "saved" | "denied" | "none" }>;
export type UnsaveResult = Readonly<{ outcome: "removed" | "denied" }>;

export function savedPlacements({ transaction, saved, placements, organisations }: Dependencies) {
  // Done for the person asking, or nothing where they may not have bookmarks.
  const asking = <Result>(
    actor: Actor | undefined,
    work: (context: TransactionContext, userId: string) => Promise<Result>,
  ): Promise<Result | undefined> =>
    readWithin(
      transaction,
      actor,
      async (_, who) => (maySavePlacements(who, undefined) ? who.userId : undefined),
      work,
    );

  return {
    async save(actor: Actor | undefined, slug: string): Promise<BookmarkResult> {
      const result = await asking<BookmarkResult>(actor, async (context, userId) => {
        const found = isSlug(slug) ? await placements.findPublished(context, slug) : undefined;
        if (!found) return { outcome: "none" };
        await saved.add(context, userId, found.placement.id);
        return { outcome: "saved" };
      });
      return result ?? { outcome: "denied" };
    },
    async remove(actor: Actor | undefined, slug: string): Promise<UnsaveResult> {
      const result = await asking<UnsaveResult>(actor, async (context, userId) => {
        if (isSlug(slug)) await saved.remove(context, userId, slug);
        return { outcome: "removed" };
      });
      return result ?? { outcome: "denied" };
    },
    savedAmong: (actor: Actor | undefined, slugs: ReadonlyArray<string>) =>
      asking(actor, (context, userId) => saved.savedAmong(context, userId, slugs.filter(isSlug))),
    count: (actor: Actor | undefined) =>
      asking(actor, (context, userId) => saved.count(context, userId)),
    // The form says which answers of each are public.
    list: (actor: Actor | undefined, page: number, form: Form) =>
      asking<Page<SavedEntry>>(actor, async (context, userId) => {
        const marks = await saved.list(context, userId, pageQuery(page));
        const found = await placements.findPublishedAmong(
          context,
          marks.map(({ slug }) => slug),
        );
        const views = await publicViews(organisations, context, form, found);
        const bySlug = new Map(views.map((view) => [view.slug, view]));
        return toPage(
          marks.map((mark) => ({ ...mark, placement: bySlug.get(mark.slug) })),
          page,
        );
      }),
  };
}
