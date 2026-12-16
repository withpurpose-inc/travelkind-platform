// What the audit record keeps of an application: that it was made, how its status
// changed, that it was discarded, and that a note was added. Nothing answered,
// said or written is kept there.
import type { AuditActor, AuditLog } from "../audit";
import type { Role } from "../identity";
import type { TransactionContext } from "../ports";
import type { Application } from "./model";
import type { ApplicationStatus } from "./state";

type Change = Readonly<{
  by: AuditActor<Role>;
  application: Application;
  // The status it had: none for a new application.
  from?: ApplicationStatus;
}>;

const ENTITY = "application";

export async function recordApplication(
  audit: AuditLog<Role>,
  context: TransactionContext,
  { by, application: { id, status }, from }: Change,
): Promise<void> {
  if (from === status) return;
  await audit.record(context, {
    ...by,
    action: from ? "application.status_changed" : "application.created",
    entityType: ENTITY,
    entityId: id,
    before: from && { status: from },
    after: { status },
  });
}

export const recordDiscarded = (
  audit: AuditLog<Role>,
  context: TransactionContext,
  by: AuditActor<Role>,
  { id }: Application,
) =>
  audit.record(context, {
    ...by,
    action: "application.discarded",
    entityType: ENTITY,
    entityId: id,
    before: { status: "draft" },
  });

export const recordNote = (
  audit: AuditLog<Role>,
  context: TransactionContext,
  by: AuditActor<Role>,
  applicationId: string,
  noteId: string,
) =>
  audit.record(context, {
    ...by,
    action: "application.note_added",
    entityType: ENTITY,
    entityId: applicationId,
    after: { note: noteId },
  });
