// What the audit record keeps of a placement: that it was made, and how its
// status has changed. Nothing it answered or was told is kept there.
import type { AuditActor, AuditLog } from "../audit";
import type { Role } from "../identity";
import type { TransactionContext } from "../ports";
import type { Placement } from "./model";
import type { PlacementStatus } from "./state";

type Change = Readonly<{
  by: AuditActor<Role>;
  placement: Placement;
  // The status it had: none for a new placement.
  from?: PlacementStatus;
}>;

export async function recordPlacement(
  audit: AuditLog<Role>,
  context: TransactionContext,
  { by, placement: { id, status }, from }: Change,
): Promise<void> {
  if (from === status) return;
  await audit.record(context, {
    ...by,
    action: from ? "placement.status_changed" : "placement.created",
    entityType: "placement",
    entityId: id,
    before: from && { status: from },
    after: { status },
  });
}
