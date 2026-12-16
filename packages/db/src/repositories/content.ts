// The editable wording, and the history of its changes (docs/03 §4).
import type { ContentRepository } from "@travelkind/core";
import { eq } from "drizzle-orm";
import { contentBlock } from "../schema/content";
import { keepHistory } from "./content-history";
import { sessionOf, type Session } from "../transaction";
import { updateVersioned } from "../versioned-update";

type Row = typeof contentBlock.$inferSelect;

const toBlock = ({ id, version, key, body }: Row) => ({ id, version, key, body });

// Keeps the block as it now stands.
const keep = (session: Session, row: Row) =>
  keepHistory(session, "content_block", row, { key: row.key, body: row.body }, row.updatedBy);

export const createContentRepository = (): ContentRepository => ({
  async find(context, key) {
    const [found] = await sessionOf(context)
      .select()
      .from(contentBlock)
      .where(eq(contentBlock.key, key));
    return found && toBlock(found);
  },
  async addDefault(context, { key, body }) {
    const session = sessionOf(context);
    const [saved] = await session
      .insert(contentBlock)
      .values({ key, body })
      .onConflictDoNothing({ target: contentBlock.key })
      .returning();
    if (saved) await keep(session, saved);
    return Boolean(saved);
  },
  async change(context, read, body, changedBy) {
    const session = sessionOf(context);
    const changed = await updateVersioned(session, contentBlock, {
      id: read.id,
      readVersion: read.version,
      values: { body, updatedBy: changedBy },
    });
    await keep(session, changed);
    return toBlock(changed);
  },
});
