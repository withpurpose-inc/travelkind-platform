// Work done after a change, outside the request that made it (ADR-08).
import type { TransactionContext } from "./transaction";

type NotificationJob = Readonly<{ notificationId: string }>;
// What signs the person in is in the job, because it is saved nowhere else. It
// goes under a name that keeps it out of logs and error reports. The job is of no
// use after `validUntil`, an ISO date.
type SignInJob = NotificationJob &
  Readonly<{ secret: Readonly<Record<string, string>>; validUntil: string }>;
type FeeDueJob = Readonly<{ applicationId: string }>;
type UnpublishJob = Readonly<{ placementId: string }>;

// Each queue and what its jobs carry. A feature adds its queue here.
export type JobData = Readonly<{
  // Send one notification (docs/05-notifications.md).
  "email.send": NotificationJob;
  // The email.send jobs that ran out of attempts.
  "email.failed": NotificationJob;
  // Send a sign-in code or an Admin's invitation.
  "email.auth": SignInJob;
  // Say that an application's fee is now due.
  "fee.due": FeeDueJob;
  // The fee.due jobs that ran out of attempts.
  "fee.due.failed": FeeDueJob;
  // Remove the public copies of images a placement no longer shows.
  "media.unpublish": UnpublishJob;
  // The media.unpublish jobs that ran out of attempts.
  "media.unpublish.failed": UnpublishJob;
}>;

export type QueueName = keyof JobData;

export type Job<Name extends QueueName> = Readonly<{
  data: JobData[Name];
  // True when a failure now would not be retried.
  lastAttempt: boolean;
}>;

export type JobHandlers = {
  readonly [Name in QueueName]?: (job: Job<Name>) => Promise<void>;
};

export type Worker = Readonly<{
  // Lets the job in progress finish, and starts no more. Calling it again is
  // harmless.
  stop: () => Promise<void>;
}>;

// Only queues with a handler are served. A handler that throws is run again
// until the queue's attempts run out, and the job then moves to the queue's dead
// letter queue, if it has one. A job can run more than once, so a handler checks
// what has already been done.
export interface JobQueue {
  // Saves a job as part of the transaction: it exists only if that commits.
  // With runAfter it is held back until then. An unreadable date is refused,
  // here and as a deadline.
  enqueue<Name extends QueueName>(
    context: TransactionContext,
    queue: Name,
    data: JobData[Name],
    options?: Readonly<{ runAfter: Date }>,
  ): Promise<void>;
  // Handles jobs as they arrive, until stopped.
  work(handlers: JobHandlers): Promise<Worker>;
  // Handles the jobs that are due, then returns. Starts none after the deadline.
  drain(handlers: JobHandlers, deadline: Date): Promise<void>;
}
