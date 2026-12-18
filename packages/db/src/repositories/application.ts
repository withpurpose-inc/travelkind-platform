// Applications, and what Admin writes about them (docs/03 §3). A query reaches
// only what its scope may read: the scope is part of the statement, so that no
// page can read past it.
import {
  StaleWriteError,
  type Application,
  type ApplicationCounts,
  type ApplicationRepository,
  type ApplicationScope,
  type SupportNote,
} from "@travelkind/core";
import { and, count, desc, eq, gte, inArray, lt, ne, type SQL } from "drizzle-orm";
import { lockName } from "../lock";
import { placement } from "../schema/placement";
import { application, applicationSupportNote } from "../schema/application";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";

const toApplication = (row: typeof application.$inferSelect): Application => ({
  id: row.id,
  version: row.version,
  placementId: row.placementId,
  volunteerId: row.volunteerId,
  number: row.number,
  status: row.status,
  answers: row.answers,
  formVersion: row.fieldSetVersion,
  placementSubmissionId: row.placementSubmissionId,
  submittedAt: row.submittedAt ?? undefined,
  hostDecidedAt: row.hostDecidedAt ?? undefined,
  volunteerDecidedAt: row.volunteerDecidedAt ?? undefined,
  decisionMessage: row.decisionMessage ?? undefined,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const toNote = (row: typeof applicationSupportNote.$inferSelect): SupportNote => ({
  id: row.id,
  applicationId: row.applicationId,
  adminUserId: row.adminUserId,
  body: row.body,
  createdAt: row.createdAt,
});

// Those to any placement of the organisation.
const toPlacementsOf = (session: Session, organisationId: string) =>
  inArray(
    application.placementId,
    session
      .select({ id: placement.id })
      .from(placement)
      .where(eq(placement.organisationId, organisationId)),
  );

// What keeps a query to the applications the scope reaches: a Volunteer's own,
// whatever their status; for a Host and for Admin, none that is still a draft.
function within(session: Session, scope: ApplicationScope): SQL | undefined {
  switch (scope.kind) {
    case "volunteer":
      return eq(application.volunteerId, scope.userId);
    case "host":
      return and(ne(application.status, "draft"), toPlacementsOf(session, scope.organisationId));
    case "admin":
      return ne(application.status, "draft");
  }
}

export const createApplicationRepository = (): ApplicationRepository => ({
  async create(context, { formVersion, ...values }) {
    const [row] = await sessionOf(context)
      .insert(application)
      .values({ ...values, answers: {}, fieldSetVersion: formVersion })
      .onConflictDoNothing({ target: [application.placementId, application.volunteerId] })
      .returning();
    return row && toApplication(row);
  },
  async find(context, scope, id) {
    const session = sessionOf(context);
    const [row] = await session
      .select()
      .from(application)
      .where(and(eq(application.id, id), within(session, scope)));
    return row && toApplication(row);
  },
  async list(context, scope, query) {
    const { statuses, placementId, organisationId, sentFrom, sentBefore } = query;
    const session = sessionOf(context);
    const rows = await session
      .select()
      .from(application)
      .where(
        and(
          within(session, scope),
          statuses && inArray(application.status, [...statuses]),
          placementId ? eq(application.placementId, placementId) : undefined,
          organisationId ? toPlacementsOf(session, organisationId) : undefined,
          sentFrom ? gte(application.submittedAt, sentFrom) : undefined,
          sentBefore ? lt(application.submittedAt, sentBefore) : undefined,
        ),
      )
      .orderBy(desc(application.updatedAt), desc(application.number))
      .limit(query.limit)
      .offset(query.offset);
    return rows.map(toApplication);
  },
  async countByStatus(context, scope) {
    const session = sessionOf(context);
    const rows = await session
      .select({ status: application.status, held: count() })
      .from(application)
      .where(within(session, scope))
      .groupBy(application.status);
    return Object.fromEntries(rows.map(({ status, held }) => [status, held]));
  },
  async countByPlacement(context, scope) {
    const session = sessionOf(context);
    const rows = await session
      .select({ placementId: application.placementId, status: application.status, held: count() })
      .from(application)
      .where(within(session, scope))
      .groupBy(application.placementId, application.status);
    const tallies = new Map<string, ApplicationCounts>();
    for (const { placementId, status, held } of rows) {
      tallies.set(placementId, { ...tallies.get(placementId), [status]: held });
    }
    return [...tallies].map(([placementId, counts]) => ({ placementId, counts }));
  },
  async update(context, read, { formVersion, ...change }) {
    const row = await updateVersioned(sessionOf(context), application, {
      id: read.id,
      readVersion: read.version,
      values: { ...change, fieldSetVersion: formVersion },
    });
    return toApplication(row);
  },
  async lockVolunteer(context, userId) {
    await lockName(context, `travelkind applications of ${userId}`);
  },
  async discard(context, read) {
    const removed = await sessionOf(context)
      .delete(application)
      .where(
        and(
          eq(application.id, read.id),
          eq(application.version, read.version),
          eq(application.status, "draft"),
        ),
      )
      .returning({ id: application.id });
    if (removed.length === 0) throw new StaleWriteError();
  },
  async addNote(context, values) {
    const [row] = await sessionOf(context)
      .insert(applicationSupportNote)
      .values(values)
      .returning();
    return toNote(row);
  },
  async notesOf(context, _admin, applicationId) {
    const rows = await sessionOf(context)
      .select()
      .from(applicationSupportNote)
      .where(eq(applicationSupportNote.applicationId, applicationId))
      .orderBy(desc(applicationSupportNote.createdAt), desc(applicationSupportNote.id));
    return rows.map(toNote);
  },
});
