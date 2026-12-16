// Placements and their submissions (docs/03 §2).
import type {
  Placement,
  PlacementRepository,
  PlacementScope,
  PlacementSubmission,
} from "@travelkind/core";
import {
  and,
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
  async update(context, read, { formVersion, ...change }) {
    const row = await updateVersioned(sessionOf(context), placement, {
      id: read.id,
      readVersion: read.version,
      values: { ...change, fieldSetVersion: formVersion },
    });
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
