// Core's use cases for inviting Admins, wired to the app's own database and queue.
import {
  inviteAdmin,
  listInvitations,
  withdrawInvitation,
  type InvitationDependencies,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import { createAuditLog, createInvitationRepository, createUserRepository } from "@travelkind/db";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  onMessageQueued: InvitationDependencies["onMessageQueued"];
}>;

export function invitationUseCases(given: Dependencies) {
  const dependencies: InvitationDependencies = {
    ...given,
    invitations: createInvitationRepository(),
    users: createUserRepository(),
    audit: createAuditLog(),
    now: () => new Date(),
  };
  return {
    invite: inviteAdmin(dependencies),
    withdraw: withdrawInvitation(dependencies),
    list: listInvitations(dependencies),
  };
}
