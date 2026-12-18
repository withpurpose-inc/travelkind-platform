// Where placements are kept. packages/db implements this.
import type { Scope } from "../identity";
import type { ImageSnapshot } from "../media";
import type { PlacementCriteria } from "./criteria";
import type { PlacementListing } from "./listing";
import type { TransactionContext } from "../ports";
import type {
  Placement,
  PlacementChange,
  PlacementSubmission,
  Review,
  SubmissionDraft,
  Verdict,
} from "./model";
import type { PlacementStatus } from "./state";

// A Volunteer's scope reaches no unpublished placement.
export type PlacementScope = Extract<Scope, { kind: "host" | "admin" }>;

export type PlacementQuery = Readonly<{
  // Left out, whatever the status.
  statuses?: ReadonlyArray<PlacementStatus>;
  // Those that are live as well, whatever their status: a live placement being
  // revised is a draft, and is still one the public reads.
  alsoLive?: boolean;
  limit: number;
  offset: number;
}>;

// A placement that is published, with the approved submission the public sees.
export type PublishedPlacement = Readonly<{
  placement: Placement;
  submission: PlacementSubmission;
}>;

export type PlacementCounts = Partial<Record<PlacementStatus, number>>;

export interface PlacementRepository {
  // A new draft, with the next number.
  create(
    context: TransactionContext,
    values: Pick<Placement, "organisationId" | "formVersion">,
  ): Promise<Placement>;
  // Nothing for a placement outside the scope, as for one that isn't there.
  find(
    context: TransactionContext,
    scope: PlacementScope,
    id: string,
  ): Promise<Placement | undefined>;
  // Those of the IDs that name a placement within the scope, in no order.
  findMany(
    context: TransactionContext,
    scope: PlacementScope,
    ids: ReadonlyArray<string>,
  ): Promise<ReadonlyArray<Placement>>;
  // Those within the scope, the latest changed first.
  list(
    context: TransactionContext,
    scope: PlacementScope,
    query: PlacementQuery,
  ): Promise<ReadonlyArray<Placement>>;
  // How many of those within the scope are in each status that any is in.
  countByStatus(context: TransactionContext, scope: PlacementScope): Promise<PlacementCounts>;
  // Refused as a stale write when the placement changed after it was read.
  update(context: TransactionContext, read: Placement, change: PlacementChange): Promise<Placement>;
  addSubmission(context: TransactionContext, draft: SubmissionDraft): Promise<PlacementSubmission>;
  // Writes what was said, and decided if anything was, on the latest submission
  // of a placement that has one. What is left out is emptied.
  reviewLatest(
    context: TransactionContext,
    placement: Placement,
    review: Review & Partial<Verdict>,
  ): Promise<PlacementSubmission>;
  // Only a placement that is published: one never published, or taken down, is
  // none, whoever asks.
  findPublished(context: TransactionContext, slug: string): Promise<PublishedPlacement | undefined>;
  // Those of the addresses that are published, in no order.
  findPublishedAmong(
    context: TransactionContext,
    slugs: ReadonlyArray<string>,
  ): Promise<ReadonlyArray<PublishedPlacement>>;
  // How many live placements match, whatever page is asked for.
  countPublished(context: TransactionContext, criteria: PlacementCriteria): Promise<number>;
  // The live placements that match, a window of them: by how well the keywords
  // fit when there are any, and the latest published first otherwise.
  searchPublished(
    context: TransactionContext,
    criteria: PlacementCriteria,
    window: Readonly<{ limit: number; offset: number }>,
  ): Promise<ReadonlyArray<PublishedPlacement>>;
  // Every live placement, for making their listings again: each is held against
  // change until the transaction ends.
  listLive(context: TransactionContext): Promise<ReadonlyArray<PublishedPlacement>>;
  // Replaces what a live placement is found by, without any other change.
  setListing(
    context: TransactionContext,
    placementId: string,
    listing: PlacementListing,
  ): Promise<void>;
  // As `findPublished`, by the placement's ID: for what is done to a placement an
  // application names.
  findLive(context: TransactionContext, id: string): Promise<PublishedPlacement | undefined>;
  // The images of what the public reads of an organisation: those of the
  // published submission of each of its live placements.
  liveImages(
    context: TransactionContext,
    organisationId: string,
  ): Promise<ReadonlyArray<ImageSnapshot>>;
  // Taken, until the transaction ends, by whatever changes which of an
  // organisation's images are public.
  lockPublicImages(context: TransactionContext, organisationId: string): Promise<void>;
  // One submission by its ID, as it was sent: for what names the version it was
  // made against. Whether the one asking may see it is the caller's to say.
  findSubmission(context: TransactionContext, id: string): Promise<PlacementSubmission | undefined>;
  // The submissions of a placement within the scope, the latest first.
  submissionsOf(
    context: TransactionContext,
    scope: PlacementScope,
    placementId: string,
  ): Promise<ReadonlyArray<PlacementSubmission>>;
}
