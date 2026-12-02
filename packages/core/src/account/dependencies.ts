// What the use cases of signing in need from outside, each taking what it uses.
import type { AuditLog } from "../audit";
import type { AuthIdentityRepository, Role, UserRepository } from "../identity";
import type { InvitationRepository } from "../invitation";
import type { NotificationRepository } from "../notification";
import type { AuthProvider, JobQueue, RateLimiter, Transaction } from "../ports";

export type AccountDependencies = Readonly<{
  auth: AuthProvider;
  transaction: Transaction;
  users: UserRepository;
  identities: AuthIdentityRepository;
  invitations: InvitationRepository;
  limiter: RateLimiter;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
  audit: AuditLog<Role>;
  // Told that a message's job is saved, so that it need not wait for the next
  // run. Returns at once and never fails: the message is saved by then, and time
  // spent here would show who was sent a code.
  onMessageQueued: () => void;
  // The time now.
  now: () => Date;
}>;
