// Every change of the content Admin edits is kept, as the record then stood
// (docs/03 §4). The one place that writes it.
import { contentHistory } from "../schema/content";
import type { Session } from "../transaction";

type Subject = typeof contentHistory.$inferInsert.subjectType;

export const keepHistory = (
  session: Session,
  subjectType: Subject,
  record: Readonly<{ id: string; version: number }>,
  content: Readonly<Record<string, unknown>>,
  changedBy: string | null,
) =>
  session.insert(contentHistory).values({
    subjectType,
    subjectId: record.id,
    version: record.version,
    content,
    changedBy,
  });
