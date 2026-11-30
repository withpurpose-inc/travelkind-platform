// Giving jobs to their handlers.
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { scrubError, type JobData, type JobHandlers, type QueueName } from "@travelkind/core";
import type { JobWithMetadata, PgBoss } from "pg-boss";

export const servedQueues = (handlers: JobHandlers) =>
  (Object.keys(handlers) as QueueName[]).filter((queue) => handlers[queue]);

// Reads the queues into pg-boss, which fails for one that was never set up. It
// must happen before a job is taken: pg-boss would otherwise read an unknown
// queue through its pool while the taking holds a connection, and with the pool
// full neither could go on.
export async function loadQueues(boss: PgBoss, queues: QueueName[]) {
  // Looking for a job that can't exist is the way to load a queue that changes
  // nothing.
  await Promise.all(queues.map((queue) => boss.findJobs(queue, { id: randomUUID() })));
}

export async function handle<Name extends QueueName>(
  queue: Name,
  handlers: JobHandlers,
  job: JobWithMetadata<JobData[Name]>,
) {
  const handler: JobHandlers[Name] = handlers[queue];
  try {
    await handler?.({ data: job.data, lastAttempt: job.retryCount >= job.retryLimit });
  } catch (error) {
    // The queue keeps what a handler failed with, beside the job.
    throw scrubError(error instanceof Error ? error : new Error(String(error)));
  }
}

// A handler that never returns must not hold a run for ever. It can't be
// stopped, only given up on.
export async function withinSeconds(seconds: number, work: Promise<void>) {
  const done = new AbortController();
  const tooLong = pause(seconds * 1000, undefined, { signal: done.signal }).then(() => {
    throw new Error(`The job ran for longer than ${seconds} seconds`);
  });
  try {
    await Promise.race([work, tooLong]);
  } finally {
    done.abort();
  }
}

// Takes the next due job of a queue. It is taken in a transaction, so that one
// reached only after the run is over is left exactly as it was.
async function takeInTime<Name extends QueueName>(boss: PgBoss, queue: Name, over: () => boolean) {
  const claim = await boss.getDb().beginTransaction?.();
  if (!claim) throw new Error("pg-boss can't open a transaction on this connection");
  try {
    const [job] = await boss.fetch<JobData[Name]>(queue, { includeMetadata: true, db: claim.db });
    if (!job || over()) return undefined;
    await claim.commit();
    return job;
  } finally {
    // Does nothing once committed.
    await claim.rollback();
  }
}

// Takes and handles the next due job of a queue, if there is one.
async function runNext<Name extends QueueName>(
  boss: PgBoss,
  queue: Name,
  handlers: JobHandlers,
  over: () => boolean,
): Promise<boolean> {
  const job = await takeInTime(boss, queue, over);
  if (!job) return false;
  try {
    await withinSeconds(job.expireInSeconds, handle(queue, handlers, job));
  } catch (error) {
    // Either the handler's failure, or that it took too long.
    await boss.fail(queue, job, error as Error);
    return true;
  }
  await boss.complete(queue, job);
  return true;
}

// Takes one job from each queue in turn, so that a long queue does not keep the
// others waiting, until none is due or the run is over.
export async function runDue(boss: PgBoss, handlers: JobHandlers, over: () => boolean) {
  let found = true;
  while (found) {
    found = false;
    for (const queue of servedQueues(handlers)) {
      if (over()) return;
      if (await runNext(boss, queue, handlers, over)) found = true;
    }
  }
}
