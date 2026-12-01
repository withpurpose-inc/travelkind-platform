// What the audit record keeps of an organisation: that it was made, and how its
// status has changed. Nothing it answered is kept there (docs/03 §4, §6).
import type { AuditActor, AuditLog } from "../audit";
import type { Role } from "../identity";
import type { TransactionContext } from "../ports";
import type { Organisation } from "./model";
import type { OrganisationStatus } from "./state";

type Change = Readonly<{
  by: AuditActor<Role>;
  organisation: Organisation;
  // The status it had: none for a new organisation.
  from?: OrganisationStatus;
}>;

export async function recordStatus(
  audit: AuditLog<Role>,
  context: TransactionContext,
  { by, organisation: { id, status }, from }: Change,
): Promise<void> {
  if (from === status) return;
  await audit.record(context, {
    ...by,
    action: from ? "organisation.status_changed" : "organisation.created",
    entityType: "organisation",
    entityId: id,
    before: from && { status: from },
    after: { status },
  });
}
