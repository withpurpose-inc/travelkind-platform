// The terms Admin keeps, and the history of their changes (docs/03 §4).
import type { Term, TermRepository } from "@travelkind/core";
import { asc, eq } from "drizzle-orm";
import { taxonomyTerm } from "../schema/taxonomy";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";
import { keepHistory } from "./content-history";

type Row = typeof taxonomyTerm.$inferSelect;

const toTerm = (row: Row): Term => ({
  id: row.id,
  version: row.version,
  kind: row.kind,
  key: row.key,
  label: row.label,
  retired: row.retired,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

// Keeps the term as it now stands.
const keep = (session: Session, row: Row, changedBy: string) =>
  keepHistory(
    session,
    "taxonomy_term",
    row,
    { kind: row.kind, key: row.key, label: row.label, retired: row.retired },
    changedBy,
  );

export const createTermRepository = (): TermRepository => ({
  async list(context, kind) {
    const rows = await sessionOf(context)
      .select()
      .from(taxonomyTerm)
      .where(eq(taxonomyTerm.kind, kind))
      .orderBy(asc(taxonomyTerm.createdAt), asc(taxonomyTerm.id));
    return rows.map(toTerm);
  },
  async find(context, id) {
    const [found] = await sessionOf(context)
      .select()
      .from(taxonomyTerm)
      .where(eq(taxonomyTerm.id, id));
    return found && toTerm(found);
  },
  async add(context, draft, addedBy) {
    const session = sessionOf(context);
    const [saved] = await session
      .insert(taxonomyTerm)
      .values(draft)
      .onConflictDoNothing({ target: [taxonomyTerm.kind, taxonomyTerm.key] })
      .returning();
    if (!saved) return undefined;
    await keep(session, saved, addedBy);
    return toTerm(saved);
  },
  async change(context, read, { label, retired }, changedBy) {
    const session = sessionOf(context);
    const changed = await updateVersioned(session, taxonomyTerm, {
      id: read.id,
      readVersion: read.version,
      values: { label, retired },
    });
    await keep(session, changed, changedBy);
    return toTerm(changed);
  },
});
