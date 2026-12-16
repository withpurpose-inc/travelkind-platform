// What a job queue contract case works with, and the steps the cases share.
import type { Job, JobHandlers, JobQueue, Transaction } from "@travelkind/core";
import type { QueueSettings } from "../../../src/jobs/queue-settings";
import { QUEUES } from "../../../src/jobs/queues";

export type JobQueueSubject = Readonly<{
  transaction: Transaction;
  // Set up with CONTRACT_QUEUES, and retrying without delay.
  jobs: JobQueue;
  // How long to wait for something that should happen on its own.
  patienceMs: number;
}>;

// The queue settings every adapter is given for the contract: the app's own, but
// with the attempts the cases count, no wait between them, and one job at a time,
// for the cases follow them one by one. Taking several is each adapter's to test.
export const CONTRACT_QUEUES: QueueSettings = {
  ...QUEUES,
  "email.send": {
    ...QUEUES["email.send"],
    attempts: 3,
    retryDelaySeconds: 0,
    backoff: false,
    atOnce: undefined,
  },
  "email.failed": { ...QUEUES["email.failed"], attempts: 1 },
};

type Seen = Job<"email.send">;

export const save = (subject: JobQueueSubject, id: string, options?: { runAfter: Date }) =>
  subject.transaction.run((context) =>
    subject.jobs.enqueue(context, "email.send", { notificationId: id }, options),
  );

// Handlers for email.send that note each job, and fail when `fails` says so.
export function recorder(fails: (job: Seen, run: number) => boolean = () => false) {
  const seen: Seen[] = [];
  const handlers: JobHandlers = {
    "email.send": async (job) => {
      seen.push(job);
      if (fails(job, seen.length)) throw new Error("asked to fail");
    },
  };
  return { seen, handlers, ids: () => seen.map((job) => job.data.notificationId).sort() };
}

// One run of the due jobs, with all the time it needs.
export const drain = (subject: JobQueueSubject, handlers: JobHandlers) =>
  subject.jobs.drain(handlers, new Date(Date.now() + subject.patienceMs));

// More runs than any job has attempts, so that nothing due is left over.
export async function drainAll(subject: JobQueueSubject, handlers: JobHandlers) {
  const most = Math.max(...Object.values(CONTRACT_QUEUES).map((queue) => queue.attempts));
  for (let run = 0; run <= most + 1; run += 1) await drain(subject, handlers);
}
