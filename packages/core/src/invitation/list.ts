// The invitations an Admin sees, newest first.
import type { Actor } from "../identity";
import type { InvitationDependencies } from "./dependencies";
import { isOpen, type AdminInvitation, type InvitationStatus } from "./model";
import { mayInviteAdmins } from "./policy";

// A pending invitation whose time has passed is told as it is: expired.
export type ListedInvitation = Readonly<AdminInvitation & { shownAs: InvitationStatus }>;

export type Invitations =
  | Readonly<{ outcome: "listed"; invitations: ReadonlyArray<ListedInvitation> }>
  | Readonly<{ outcome: "denied" }>;

// More than anyone reads at once.
const MOST = 50;

export function listInvitations({ transaction, invitations, now }: InvitationDependencies) {
  return async (actor: Actor | undefined): Promise<Invitations> => {
    if (!actor || !mayInviteAdmins(actor, undefined)) return { outcome: "denied" };
    const found = await transaction.run((context) => invitations.list(context, MOST));
    const at = now();
    return {
      outcome: "listed",
      invitations: found.map((one) => ({
        ...one,
        shownAs: one.status === "pending" && !isOpen(one, at) ? "expired" : one.status,
      })),
    };
  };
}
