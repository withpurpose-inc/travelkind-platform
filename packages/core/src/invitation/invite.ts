// Inviting someone to be an Admin: the invitation, and the email that tells them.
import { SYSTEM_ACTOR } from "../audit";
import { typedAddress, type Actor } from "../identity";
import { queueSignInMessage } from "../notification";
import type { InvitationDependencies } from "./dependencies";
import { isOpen, type AdminInvitation } from "./model";
import { mayInviteAdmins } from "./policy";
import { INVITATION } from "./rules";
import { settleInvitation } from "./settle";

export type Invited =
  | Readonly<{ outcome: "invited"; invitation: AdminInvitation }>
  | Readonly<{ outcome: "invalid" }>
  | Readonly<{ outcome: "already-admin" }>
  | Readonly<{ outcome: "already-invited" }>
  | Readonly<{ outcome: "denied" }>;

// `link` is the address in the email that opens the page for accepting.
export function inviteAdmin(dependencies: InvitationDependencies) {
  const { transaction, invitations, users, notifications, jobs, audit, onMessageQueued, now } =
    dependencies;
  return async (actor: Actor | undefined, typed: string, link: string): Promise<Invited> => {
    if (!actor || !mayInviteAdmins(actor, undefined)) return { outcome: "denied" };
    const email = typedAddress(typed);
    if (email === undefined) return { outcome: "invalid" };
    const outcome = await transaction.run(async (context): Promise<Invited> => {
      const user = await users.findByEmail(context, email);
      if (user && (await users.rolesOf(context, user.id)).includes("admin")) {
        return { outcome: "already-admin" };
      }
      const pending = await invitations.findPending(context, email);
      if (pending && isOpen(pending, now())) return { outcome: "already-invited" };
      // One that ran out of time is closed first, so that a new one can be made.
      if (pending) {
        const by = { actorRole: SYSTEM_ACTOR } as const;
        await settleInvitation(dependencies, context, {
          id: pending.id,
          status: "expired",
          at: now(),
          by,
        });
      }
      const expiresAt = new Date(now().getTime() + INVITATION.validSeconds * 1000);
      const invitation = await invitations.add(context, {
        email,
        invitedBy: actor.userId,
        expiresAt,
      });
      if (!invitation) return { outcome: "already-invited" };
      await audit.record(context, {
        actorRole: "admin",
        actorUserId: actor.userId,
        action: "admin_invitation.created",
        entityType: "admin_invitation",
        entityId: invitation.id,
      });
      await queueSignInMessage({ notifications, jobs }, context, {
        event: "admin.invited",
        role: "admin",
        recipientEmail: email,
        recipientUserId: user?.id,
        secret: { link },
        validUntil: expiresAt,
      });
      return { outcome: "invited", invitation };
    });
    if (outcome.outcome === "invited") onMessageQueued();
    return outcome;
  };
}
