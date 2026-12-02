// The Host conditions in PostgreSQL (docs/03 §1).
import type { ConditionsRepository, ConditionsVersion } from "@travelkind/core";
import { desc, eq, sql } from "drizzle-orm";
import { conditionsVersion } from "../schema/organisation";
import { sessionOf } from "../transaction";

const toVersion = (row: typeof conditionsVersion.$inferSelect): ConditionsVersion => ({
  id: row.id,
  version: row.version,
  label: row.label,
  body: row.bodyMarkdown,
  publishedAt: row.publishedAt,
  isCurrent: row.isCurrent,
});

// An ID that can name a row at all: it comes from a form.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const createConditionsRepository = (): ConditionsRepository => ({
  async add(context, { label, body, isCurrent }) {
    const session = sessionOf(context);
    // The one that was current stops being, first: only one can be.
    if (isCurrent) {
      await session
        .update(conditionsVersion)
        .set({ isCurrent: false, version: sql`${conditionsVersion.version} + 1` })
        .where(eq(conditionsVersion.isCurrent, true));
    }
    const [saved] = await session
      .insert(conditionsVersion)
      .values({ label, bodyMarkdown: body, isCurrent })
      .returning();
    return toVersion(saved);
  },
  async current(context) {
    const [found] = await sessionOf(context)
      .select()
      .from(conditionsVersion)
      .where(eq(conditionsVersion.isCurrent, true));
    return found && toVersion(found);
  },
  async list(context) {
    const rows = await sessionOf(context)
      .select()
      .from(conditionsVersion)
      .orderBy(desc(conditionsVersion.publishedAt), desc(conditionsVersion.id));
    return rows.map(toVersion);
  },
  async makeCurrent(context, id) {
    if (!ID.test(id)) return false;
    const session = sessionOf(context);
    const [found] = await session
      .select({ id: conditionsVersion.id })
      .from(conditionsVersion)
      .where(eq(conditionsVersion.id, id));
    if (!found) return false;
    await session
      .update(conditionsVersion)
      .set({ isCurrent: false, version: sql`${conditionsVersion.version} + 1` })
      .where(eq(conditionsVersion.isCurrent, true));
    await session
      .update(conditionsVersion)
      .set({ isCurrent: true, version: sql`${conditionsVersion.version} + 1` })
      .where(eq(conditionsVersion.id, id));
    return true;
  },
});
