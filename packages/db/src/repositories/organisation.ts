// Host organisations and who belongs to each (docs/03 §1).
import type { Organisation, OrganisationRepository } from "@travelkind/core";
import { and, asc, count, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { organisation, organisationMember } from "../schema/organisation";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";

type Row = typeof organisation.$inferSelect;

const toOrganisation = (row: Row, memberIds: ReadonlyArray<string>): Organisation => ({
  id: row.id,
  version: row.version,
  status: row.status,
  details: row.details,
  detailsFormVersion: row.detailsFieldSetVersion,
  activatedAt: row.activatedAt ?? undefined,
  memberIds,
});

// Each row with the users who belong to it.
async function withMembers(session: Session, rows: ReadonlyArray<Row>) {
  if (rows.length === 0) return [];
  const ids = rows.map(({ id }) => id);
  const members = await session
    .select()
    .from(organisationMember)
    .where(inArray(organisationMember.organisationId, ids))
    .orderBy(asc(organisationMember.userId));
  return rows.map((row) => {
    const own = members.filter(({ organisationId }) => organisationId === row.id);
    return toOrganisation(
      row,
      own.map(({ userId }) => userId),
    );
  });
}

async function findWhere(session: Session, condition: SQL | undefined) {
  const rows = await session.select().from(organisation).where(condition);
  const [found] = await withMembers(session, rows);
  return found;
}

export const createOrganisationRepository = (): OrganisationRepository => ({
  async lockMember(context, userId) {
    // Held until the transaction ends.
    const name = `travelkind organisation of ${userId}`;
    await sessionOf(context).execute(sql`SELECT pg_advisory_xact_lock(hashtext(${name}))`);
  },
  async ofMember(context, userId) {
    const session = sessionOf(context);
    const theirs = session
      .select({ id: organisationMember.organisationId })
      .from(organisationMember)
      .where(eq(organisationMember.userId, userId));
    return findWhere(session, inArray(organisation.id, theirs));
  },
  async find(context, scope, id) {
    const within = scope.kind === "host" ? eq(organisation.id, scope.organisationId) : undefined;
    return findWhere(sessionOf(context), and(eq(organisation.id, id), within));
  },
  async findMany(context, ids) {
    if (ids.length === 0) return [];
    const session = sessionOf(context);
    return withMembers(
      session,
      await session.select().from(organisation).where(inArray(organisation.id, ids)),
    );
  },
  async listPage(context, { limit, offset }) {
    const session = sessionOf(context);
    const rows = await session
      .select()
      .from(organisation)
      .orderBy(desc(organisation.createdAt), desc(organisation.id))
      .limit(limit)
      .offset(offset);
    return withMembers(session, rows);
  },
  async countByStatus(context) {
    const rows = await sessionOf(context)
      .select({ status: organisation.status, held: count() })
      .from(organisation)
      .groupBy(organisation.status);
    return Object.fromEntries(rows.map(({ status, held }) => [status, held]));
  },
  async create(context, ownerId, { status, details, detailsFormVersion }) {
    const session = sessionOf(context);
    const [saved] = await session
      .insert(organisation)
      .values({ status, details, detailsFieldSetVersion: detailsFormVersion })
      .returning();
    await session
      .insert(organisationMember)
      .values({ organisationId: saved.id, userId: ownerId, memberRole: "owner" });
    return toOrganisation(saved, [ownerId]);
  },
  async save(context, read, { status, details, detailsFormVersion }) {
    const changed = await updateVersioned(sessionOf(context), organisation, {
      id: read.id,
      readVersion: read.version,
      values: { status, details, detailsFieldSetVersion: detailsFormVersion },
    });
    return toOrganisation(changed, read.memberIds);
  },
  async activate(context, read) {
    const changed = await updateVersioned(sessionOf(context), organisation, {
      id: read.id,
      readVersion: read.version,
      values: { status: "active", activatedAt: sql`now()` },
    });
    return toOrganisation(changed, read.memberIds);
  },
  async lockUnsigned(context) {
    const session = sessionOf(context);
    const rows = await session
      .select()
      .from(organisation)
      .where(ne(organisation.status, "active"))
      // In one order, so that two holders can't each wait for the other.
      .orderBy(asc(organisation.id))
      .for("update");
    return withMembers(session, rows);
  },
});
