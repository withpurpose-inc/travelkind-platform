// What the use cases of inviting need from outside.
import type { AuditLog } from "../audit";
import type { Role, UserRepository } from "../identity";
import type { NotificationRepository } from "../notification";
import type { JobQueue, Transaction } from "../ports";
import type { InvitationRepository } from "./repository";

export type InvitationDependencies = Readonly<{
  transaction: Transaction;
  invitations: InvitationRepository;
  users: UserRepository;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
  audit: AuditLog<Role>;
  // Told that a message's job is saved, so that it need not wait for the next run.
  onMessageQueued: () => void;
  now: () => Date;
}>;
