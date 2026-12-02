// Ending an invitation, and saying so in the history.
import type { AuditActor, AuditLog } from "../audit";
import type { Role } from "../identity";
import type { TransactionContext } from "../ports";
import type { InvitationStatus } from "./model";
import type { InvitationRepository } from "./repository";

// What each way an invitation ends is called in the history.
const ACTIONS = {
  accepted: "admin_invitation.accepted",
  withdrawn: "admin_invitation.withdrawn",
  expired: "admin_invitation.expired",
} as const;

type Ending = Exclude<InvitationStatus, "pending">;

// Whether it was pending, and so is now ended.
export async function settleInvitation(
  { invitations, audit }: Readonly<{ invitations: InvitationRepository; audit: AuditLog<Role> }>,
  context: TransactionContext,
  { id, status, at, by }: Readonly<{ id: string; status: Ending; at: Date; by: AuditActor<Role> }>,
): Promise<boolean> {
  if (!(await invitations.settle(context, id, status, at))) return false;
  await audit.record(context, {
    ...by,
    action: ACTIONS[status],
    entityType: "admin_invitation",
    entityId: id,
  });
  return true;
}
