// Placements and their submissions (docs/03 §2).
import type {
  Placement,
  PlacementCriteria,
  PlacementListing,
  PlacementRepository,
  PlacementScope,
  PlacementSubmission,
} from "@travelkind/core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { lockName } from "../lock";
import { placement, placementSubmission } from "../schema/placement";
import { placementListing, SEARCH_CONFIG } from "../schema/placement-listing";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";

const toPlacement = (row: typeof placement.$inferSelect): Placement => ({
  id: row.id,
  version: row.version,
  organisationId: row.organisationId,
  number: row.number,
  status: row.status,
  answers: row.answers,
  formVersion: row.fieldSetVersion,
  currentSubmissionId: row.currentSubmissionId ?? undefined,
  publishedSubmissionId: row.publishedSubmissionId ?? undefined,
  slug: row.slug ?? undefined,
  updatedAt: row.updatedAt,
});

const toSubmission = (row: typeof placementSubmission.$inferSelect): PlacementSubmission => ({
  id: row.id,
  placementId: row.placementId,
  submittedBy: row.submittedBy,
  submittedAt: row.submittedAt,
  answers: row.answers,
  formVersion: row.fieldSetVersion,
  images: row.images,
  decision: row.decision ?? undefined,
  decidedBy: row.decidedBy ?? undefined,
  decidedAt: row.decidedAt ?? undefined,
  messageToHost: row.messageToHost ?? undefined,
  internalNote: row.internalNote ?? undefined,
});

// What keeps a query to the placements the scope reaches.
const within = (scope: PlacementScope) =>
  scope.kind === "host" ? eq(placement.organisationId, scope.organisationId) : undefined;

// The same as core's `isLive`: published once, and not taken down.
const live = and(isNotNull(placement.publishedSubmissionId), ne(placement.status, "archived"));

// What a visitor asked for, of the live placements that have a listing. The
// keyword is handed to the database as a value, and read as a web search is, so
// that no input is an error or an operator.
// A keyword made only of words the search ignores ("the", "-") makes an empty
// query, which matches nothing: it is then no keyword, so that it does not empty
// the list.
const matching = (q: string) => sql`(
  numnode(websearch_to_tsquery(${SEARCH_CONFIG}, ${q})) = 0
  OR ${placementListing.search} @@ websearch_to_tsquery(${SEARCH_CONFIG}, ${q})
)`;

const asked = ({ q, mode, location, expertise }: PlacementCriteria) =>
  and(
    live,
    q ? matching(q) : undefined,
    mode ? eq(placementListing.mode, mode) : undefined,
    // A place is found within the words, whatever the capitals: no pattern is made.
    location
      ? sql`position(lower(${location}) in lower(${placementListing.location})) > 0`
      : undefined,
    expertise ? sql`${expertise} = ANY(${placementListing.expertise})` : undefined,
  );

// Each placement with the submission the public reads.
const withApproved = (session: Session) =>
  session
    .select({
      placement: getTableColumns(placement),
      submission: getTableColumns(placementSubmission),
    })
    .from(placement)
    .innerJoin(placementSubmission, eq(placementSubmission.id, placement.publishedSubmissionId));

const toPublished = ({
  placement: row,
  submission,
}: {
  placement: typeof placement.$inferSelect;
  submission: typeof placementSubmission.$inferSelect;
}) => ({ placement: toPlacement(row), submission: toSubmission(submission) });

// Replaces what a placement is found by.
async function keepListing(session: Session, placementId: string, listing: PlacementListing) {
  const values = {
    text: listing.text,
    mode: listing.mode ?? null,
    location: listing.location ?? null,
    expertise: [...listing.expertise],
  };
  await session
    .insert(placementListing)
    .values({ placementId, ...values })
    .onConflictDoUpdate({
      target: placementListing.placementId,
      set: { ...values, updatedAt: sql`now()` },
    });
}

// A live placement with the approved submission the public reads.
async function publishedWith(session: Session, row?: typeof placement.$inferSelect) {
  if (!row?.publishedSubmissionId) return undefined;
  const [approved] = await session
    .select()
    .from(placementSubmission)
    .where(eq(placementSubmission.id, row.publishedSubmissionId));
  return approved && { placement: toPlacement(row), submission: toSubmission(approved) };
}

export const createPlacementRepository = (): PlacementRepository => ({
  async create(context, { organisationId, formVersion }) {
    const [row] = await sessionOf(context)
      .insert(placement)
      .values({ organisationId, answers: {}, fieldSetVersion: formVersion })
      .returning();
    return toPlacement(row);
  },
  async find(context, scope, id) {
    const [row] = await sessionOf(context)
      .select()
      .from(placement)
      .where(and(eq(placement.id, id), within(scope)));
    return row && toPlacement(row);
  },
  async findMany(context, scope, ids) {
    const rows = await sessionOf(context)
      .select()
      .from(placement)
      .where(and(inArray(placement.id, [...ids]), within(scope)));
    return rows.map(toPlacement);
  },
  async list(context, scope, { statuses, alsoLive, limit, offset }) {
    const wanted = statuses && inArray(placement.status, [...statuses]);
    const rows = await sessionOf(context)
      .select()
      .from(placement)
      .where(and(within(scope), alsoLive && wanted ? or(wanted, live) : wanted))
      .orderBy(desc(placement.updatedAt), desc(placement.number))
      .limit(limit)
      .offset(offset);
    return rows.map(toPlacement);
  },
  async countByStatus(context, scope) {
    const rows = await sessionOf(context)
      .select({ status: placement.status, held: count() })
      .from(placement)
      .where(within(scope))
      .groupBy(placement.status);
    return Object.fromEntries(rows.map(({ status, held }) => [status, held]));
  },
  async update(context, read, { formVersion, listing, ...change }) {
    const session = sessionOf(context);
    const row = await updateVersioned(session, placement, {
      id: read.id,
      readVersion: read.version,
      values: { ...change, fieldSetVersion: formVersion },
    });
    if (listing) await keepListing(session, row.id, listing);
    return toPlacement(row);
  },
  async addSubmission(context, { formVersion, ...draft }) {
    const [row] = await sessionOf(context)
      .insert(placementSubmission)
      .values({ ...draft, fieldSetVersion: formVersion })
      .returning();
    return toSubmission(row);
  },
  async reviewLatest(context, { currentSubmissionId }, review) {
    const [row] = await sessionOf(context)
      .update(placementSubmission)
      .set({
        messageToHost: review.messageToHost ?? null,
        internalNote: review.internalNote ?? null,
        decision: review.decision ?? null,
        decidedBy: review.decidedBy ?? null,
        decidedAt: review.decision ? sql`now()` : null,
      })
      // A placement with no submission matches no row.
      .where(eq(placementSubmission.id, sql`${currentSubmissionId ?? null}`))
      .returning();
    if (!row) throw new Error("The placement has no submission to review");
    return toSubmission(row);
  },
  async findPublished(context, slug) {
    const session = sessionOf(context);
    const [row] = await session
      .select()
      .from(placement)
      .where(and(eq(placement.slug, slug), live));
    return publishedWith(session, row);
  },
  async findPublishedAmong(context, slugs) {
    const rows = await withApproved(sessionOf(context)).where(
      and(inArray(placement.slug, [...slugs]), live),
    );
    return rows.map(toPublished);
  },
  async countPublished(context, criteria) {
    const [{ held }] = await sessionOf(context)
      .select({ held: count() })
      .from(placement)
      .innerJoin(placementListing, eq(placementListing.placementId, placement.id))
      .where(asked(criteria));
    return held;
  },
  async searchPublished(context, criteria, { limit, offset }) {
    const rank = criteria.q
      ? sql`ts_rank(${placementListing.search}, websearch_to_tsquery(${SEARCH_CONFIG}, ${criteria.q})) desc`
      : undefined;
    const rows = await withApproved(sessionOf(context))
      .innerJoin(placementListing, eq(placementListing.placementId, placement.id))
      .where(asked(criteria))
      .orderBy(
        ...(rank ? [rank] : []),
        sql`${placementSubmission.decidedAt} desc nulls last`,
        desc(placement.number),
      )
      .limit(limit)
      .offset(offset);
    return rows.map(toPublished);
  },
  async listLive(context) {
    const rows = await withApproved(sessionOf(context))
      .where(live)
      .orderBy(asc(placement.number))
      // Held, so that an approval made meanwhile waits and is not written over
      // by what was read before it.
      .for("update", { of: placement });
    return rows.map(toPublished);
  },
  async setListing(context, placementId, listing) {
    await keepListing(sessionOf(context), placementId, listing);
  },
  async findLive(context, id) {
    const session = sessionOf(context);
    const [row] = await session
      .select()
      .from(placement)
      .where(and(eq(placement.id, id), live));
    return publishedWith(session, row);
  },
  async liveImages(context, organisationId) {
    const rows = await sessionOf(context)
      .select({ images: placementSubmission.images })
      .from(placement)
      .innerJoin(placementSubmission, eq(placementSubmission.id, placement.publishedSubmissionId))
      .where(and(eq(placement.organisationId, organisationId), live));
    return rows.flatMap(({ images }) => images);
  },
  async lockPublicImages(context, organisationId) {
    await lockName(context, `travelkind public images of ${organisationId}`);
  },
  async findSubmission(context, id) {
    const [row] = await sessionOf(context)
      .select()
      .from(placementSubmission)
      .where(eq(placementSubmission.id, id));
    return row && toSubmission(row);
  },
  async submissionsOf(context, scope, placementId) {
    const rows = await sessionOf(context)
      .select(getTableColumns(placementSubmission))
      .from(placementSubmission)
      .innerJoin(placement, eq(placement.id, placementSubmission.placementId))
      .where(and(eq(placement.id, placementId), within(scope)))
      .orderBy(desc(placementSubmission.submittedAt), desc(placementSubmission.id));
    return rows.map(toSubmission);
  },
});
