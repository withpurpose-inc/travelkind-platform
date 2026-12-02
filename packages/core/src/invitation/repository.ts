// Where invitations are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { AdminInvitation, InvitationDraft, InvitationStatus } from "./model";

export interface InvitationRepository {
  // Saves a pending invitation, or answers with nothing when one is pending for
  // the address already.
  add(context: TransactionContext, draft: InvitationDraft): Promise<AdminInvitation | undefined>;
  // The address's pending invitation, whether or not its time has passed.
  findPending(context: TransactionContext, email: string): Promise<AdminInvitation | undefined>;
  // Newest first.
  list(context: TransactionContext, limit: number): Promise<ReadonlyArray<AdminInvitation>>;
  // Ends a pending invitation as this: false when it was not pending.
  settle(
    context: TransactionContext,
    id: string,
    status: Exclude<InvitationStatus, "pending">,
    at: Date,
  ): Promise<boolean>;
}
