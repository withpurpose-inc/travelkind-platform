// Signing in as someone invited: what makes the invitation a way in, and what
// taking it up gives.
import { SYSTEM_ACTOR, type AuditLog } from "../audit";
import type { Role, User, UserRepository } from "../identity";
import type { TransactionContext } from "../ports";
import { isOpen } from "./model";
import type { InvitationRepository } from "./repository";
import { settleInvitation } from "./settle";

type Dependencies = Readonly<{
  invitations: InvitationRepository;
  users: UserRepository;
  audit: AuditLog<Role>;
}>;

// Whether the address has an invitation that can still be taken up.
export async function hasOpenInvitation(
  { invitations }: Pick<Dependencies, "invitations">,
  context: TransactionContext,
  email: string,
  now: Date,
): Promise<boolean> {
  const pending = await invitations.findPending(context, email);
  return pending !== undefined && isOpen(pending, now);
}

// For someone who has shown the address is theirs: gives the Admin role if an
// invitation to it can be taken up, and closes the invitation. One whose time had
// passed is closed as expired. Whether the role was given.
export async function takeUpInvitation(
  dependencies: Dependencies,
  context: TransactionContext,
  user: User,
  now: Date,
): Promise<boolean> {
  const { invitations, users } = dependencies;
  const pending = await invitations.findPending(context, user.email);
  if (!pending) return false;
  const by = { actorRole: "admin", actorUserId: user.id } as const;
  if (!isOpen(pending, now)) {
    await settleInvitation(dependencies, context, {
      id: pending.id,
      status: "expired",
      at: now,
      by: { actorRole: SYSTEM_ACTOR },
    });
    return false;
  }
  await users.grantRole(context, user.id, "admin");
  await settleInvitation(dependencies, context, {
    id: pending.id,
    status: "accepted",
    at: now,
    by,
  });
  return true;
}
