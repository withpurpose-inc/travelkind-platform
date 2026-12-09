// People and the roles they hold (docs/03 §1).
import { normaliseEmail, ROLES, type User, type UserRepository } from "@travelkind/core";
import { eq, getTableColumns, sql, type SQL } from "drizzle-orm";
import { user, userRole } from "../schema/identity";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";

const toUser = (row: typeof user.$inferSelect): User => ({
  id: row.id,
  version: row.version,
  email: row.email,
  emailVerifiedAt: row.emailVerifiedAt ?? undefined,
  createdAt: row.createdAt,
  name: row.name ?? undefined,
});

async function findWhere(session: Session, condition: SQL) {
  const [found] = await session.select().from(user).where(condition);
  return found && toUser(found);
}

export const createUserRepository = (): UserRepository => ({
  async add(context, draft) {
    // Named one by one: a draft's type lets an object with more through.
    const { id, email, name } = draft;
    const [saved] = await sessionOf(context)
      .insert(user)
      .values({ id, email: normaliseEmail(email), name })
      .onConflictDoNothing()
      .returning();
    return saved && toUser(saved);
  },
  find: (context, id) => findWhere(sessionOf(context), eq(user.id, id)),
  findByEmail: (context, email) =>
    findWhere(sessionOf(context), eq(user.email, normaliseEmail(email))),
  async markEmailVerified(context, read) {
    if (read.emailVerifiedAt) return;
    await updateVersioned(sessionOf(context), user, {
      id: read.id,
      readVersion: read.version,
      values: { emailVerifiedAt: sql`now()` },
    });
  },
  async setName(context, read, name) {
    await updateVersioned(sessionOf(context), user, {
      id: read.id,
      readVersion: read.version,
      values: { name: name ?? null },
    });
  },
  async setEmail(context, read, email) {
    await updateVersioned(sessionOf(context), user, {
      id: read.id,
      readVersion: read.version,
      values: { email: normaliseEmail(email), emailVerifiedAt: sql`now()` },
    });
  },
  async rolesOf(context, userId) {
    const held = await sessionOf(context)
      .select({ role: userRole.role })
      .from(userRole)
      .where(eq(userRole.userId, userId));
    return ROLES.filter((role) => held.some((one) => one.role === role));
  },
  async holding(context, role) {
    const rows = await sessionOf(context)
      .select(getTableColumns(user))
      .from(user)
      .innerJoin(userRole, eq(userRole.userId, user.id))
      .where(eq(userRole.role, role))
      .orderBy(user.id);
    return rows.map(toUser);
  },
  async anyoneHolds(context, role) {
    const [held] = await sessionOf(context)
      .select({ userId: userRole.userId })
      .from(userRole)
      .where(eq(userRole.role, role))
      .limit(1);
    return held !== undefined;
  },
  async grantRole(context, userId, role) {
    const added = await sessionOf(context)
      .insert(userRole)
      .values({ userId, role })
      .onConflictDoNothing()
      .returning();
    return added.length > 0;
  },
});
