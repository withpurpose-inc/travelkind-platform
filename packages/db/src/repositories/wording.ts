// The overrides of the forms' wording, and the history of their changes (docs/03 §4).
import type { WordingOverride, WordingRepository } from "@travelkind/core";
import { and, eq } from "drizzle-orm";
import { contentHistory, contentOverride } from "../schema/content";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";

type Row = typeof contentOverride.$inferSelect;

// A column left empty is a piece that keeps the default.
const toOverride = (row: Row): WordingOverride => ({
  id: row.id,
  version: row.version,
  formKey: row.fieldSetKey as WordingOverride["formKey"],
  target: row.target,
  targetKey: row.targetKey,
  label: row.label ?? undefined,
  prompt: row.prompt ?? undefined,
  guidance: row.guidance ?? undefined,
});

// Keeps the override as it now stands.
const keep = (session: Session, row: Row) =>
  session.insert(contentHistory).values({
    subjectType: "content_override",
    subjectId: row.id,
    version: row.version,
    content: {
      fieldSetKey: row.fieldSetKey,
      target: row.target,
      targetKey: row.targetKey,
      label: row.label,
      prompt: row.prompt,
      guidance: row.guidance,
    },
    changedBy: row.updatedBy,
  });

export const createWordingRepository = (): WordingRepository => ({
  async list(context, formKey) {
    const rows = await sessionOf(context)
      .select()
      .from(contentOverride)
      .where(eq(contentOverride.fieldSetKey, formKey));
    return rows.map(toOverride);
  },
  async find(context, { formKey, target, targetKey }) {
    const [found] = await sessionOf(context)
      .select()
      .from(contentOverride)
      .where(
        and(
          eq(contentOverride.fieldSetKey, formKey),
          eq(contentOverride.target, target),
          eq(contentOverride.targetKey, targetKey),
        ),
      );
    return found && toOverride(found);
  },
  async add(context, { formKey, target, targetKey }, { label, prompt, guidance }, changedBy) {
    const session = sessionOf(context);
    const [saved] = await session
      .insert(contentOverride)
      .values({
        fieldSetKey: formKey,
        target,
        targetKey,
        label,
        prompt,
        guidance,
        updatedBy: changedBy,
      })
      .onConflictDoNothing()
      .returning();
    if (!saved) return undefined;
    await keep(session, saved);
    return toOverride(saved);
  },
  async change(context, read, { label, prompt, guidance }, changedBy) {
    const session = sessionOf(context);
    // Each piece not given goes back to the default.
    const changed = await updateVersioned(session, contentOverride, {
      id: read.id,
      readVersion: read.version,
      values: {
        label: label ?? null,
        prompt: prompt ?? null,
        guidance: guidance ?? null,
        updatedBy: changedBy,
      },
    });
    await keep(session, changed);
    return toOverride(changed);
  },
});
