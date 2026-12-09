// Reading placements, each as far as the person may (docs/04).
import { publicAnswers, type Answers, type Form } from "../content";
import type { Actor } from "../identity";
import {
  NO_PICTURES,
  showPictures,
  snapshotOf,
  SHOWN_LINK_SECONDS,
  type ImageSnapshot,
  type MediaRepository,
  type Pictures,
} from "../media";
import {
  pageQuery,
  toPage,
  type Page,
  type ObjectStorage,
  type Transaction,
  type TransactionContext,
  isRecordId,
} from "../ports";
import type { Placement, PlacementSubmission } from "./model";
import { mayReadOwnPlacements } from "./policy";
import type { PlacementCounts, PlacementRepository } from "./repository";
import { QUEUED_STATUSES, type PlacementStatus } from "./state";
import { asAdmin, asHost, type Organisations, type Within } from "./within";

type Dependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  organisations: Organisations;
  // Where images are, and the files of them: left out where there is no storage,
  // and then there are none to show.
  media?: MediaRepository;
  storage?: ObjectStorage;
}>;

// What anyone may be shown of a published placement: the approved answers to
// public fields, and nothing else of the record.
export type PublicPlacement = Readonly<{
  number: number;
  slug: string;
  answers: Answers;
  publishedAt?: Date;
  // The organisation's name, when it has one.
  host?: string;
  // Its images as they were when approved, by the addresses of their public files.
  pictures: Pictures;
}>;

export type PlacementRecord = Readonly<{
  placement: Placement;
  // The latest first.
  submissions: ReadonlyArray<PlacementSubmission>;
  // For a Host, the images as they are now, which is what a submission would
  // take; for an Admin, those of the latest submission, as it was sent. Each is
  // shown by a link that expires, for the files are not yet public.
  pictures: Pictures;
}>;

// A Host never sees the internal note or which Admin decided, and sees the
// message only once it is part of a decision: until then it is being written.
const asHostSees = (submission: PlacementSubmission): PlacementSubmission => ({
  ...submission,
  internalNote: undefined,
  decidedBy: undefined,
  messageToHost: submission.decision ? submission.messageToHost : undefined,
});

export function readPlacements({
  transaction,
  placements,
  organisations,
  media,
  storage,
}: Dependencies) {
  const shownIn = (
    images: ReadonlyArray<ImageSnapshot>,
    addressBy: (storage: ObjectStorage) => (key: string) => Promise<string> | string,
  ) => (storage ? showPictures(images, addressBy(storage)) : Promise.resolve(NO_PICTURES));

  // Nothing for someone who may not: an empty answer would read as "none yet".
  const asking = <Result>(
    actor: Actor | undefined,
    role: "host" | "admin",
    work: (context: TransactionContext, within: Within) => Promise<Result>,
  ): Promise<Result | undefined> => {
    if (!actor) return Promise.resolve(undefined);
    return transaction.run(async (context) => {
      const within =
        role === "admin"
          ? asAdmin(actor)
          : await asHost(organisations, context, actor, mayReadOwnPlacements);
      return within && work(context, within);
    });
  };

  const record = (actor: Actor | undefined, role: "host" | "admin", id: string) =>
    asking<PlacementRecord | undefined>(actor, role, async (context, { scope }) => {
      if (!isRecordId(id)) return undefined;
      const placement = await placements.find(context, scope, id);
      if (!placement) return undefined;
      const submissions = await placements.submissionsOf(context, scope, id);
      const images =
        role === "admin"
          ? (submissions[0]?.images ?? [])
          : media
            ? snapshotOf(
                await media.logoOf(context, placement.organisationId),
                await media.photosOf(context, placement.id),
              )
            : [];
      return {
        placement,
        submissions: role === "admin" ? submissions : submissions.map(asHostSees),
        pictures: await shownIn(
          images,
          (held) => (key) => held.signedReadUrl(key, SHOWN_LINK_SECONDS),
        ),
      };
    });

  const list = (
    actor: Actor | undefined,
    role: "host" | "admin",
    page: number,
    statuses?: ReadonlyArray<PlacementStatus>,
  ) =>
    asking<Page<Placement>>(actor, role, async (context, { scope }) => {
      const rows = await placements.list(context, scope, { ...pageQuery(page), statuses });
      return toPage(rows, page);
    });

  return {
    // The form is what says which answers are public.
    published: (address: string, form: Form) =>
      transaction.run(async (context): Promise<PublicPlacement | undefined> => {
        const found = await placements.findPublished(context, address);
        const slug = found?.placement.slug;
        if (!found || !slug) return undefined;
        const { placement, submission } = found;
        const [held] = await organisations.findMany(context, [placement.organisationId]);
        const name = held?.details.organisation_name;
        return {
          number: placement.number,
          slug,
          answers: publicAnswers(form, submission.answers),
          publishedAt: submission.decidedAt,
          host: typeof name === "string" ? name : undefined,
          pictures: await shownIn(submission.images, (held) => (key) => held.publicUrl(key)),
        };
      }),
    own: (actor: Actor | undefined, id: string) => record(actor, "host", id),
    forReview: (actor: Actor | undefined, id: string) => record(actor, "admin", id),
    listOwn: (actor: Actor | undefined, page: number) => list(actor, "host", page),
    countOwn: (actor: Actor | undefined) =>
      asking<PlacementCounts>(actor, "host", (context, { scope }) =>
        placements.countByStatus(context, scope),
      ),
    // How many placements are in each status that any is in: those the queue holds.
    countQueue: (actor: Actor | undefined) =>
      asking<PlacementCounts>(actor, "admin", (context, { scope }) =>
        placements.countByStatus(context, scope),
      ),
    // Never a draft, whatever status is asked for.
    queue: (actor: Actor | undefined, page: number, status?: PlacementStatus) =>
      list(
        actor,
        "admin",
        page,
        status ? QUEUED_STATUSES.filter((one) => one === status) : QUEUED_STATUSES,
      ),
  };
}
