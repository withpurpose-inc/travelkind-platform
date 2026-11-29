// The job queue on PostgreSQL, through pg-boss (ADR-08). The release step must
// have set it up (setup.ts).
import type { JobData, JobQueue, QueueName } from "@travelkind/core";
import { sessionOf } from "@travelkind/db/transaction";
import { sql } from "drizzle-orm";
import { fromDrizzle, type JobWithMetadata } from "pg-boss";
import { timeOf } from "../due-time";
import { createBoss, type BossSettings } from "./boss";
import { handle, loadQueues, runDue, servedQueues } from "./run";

type Settings = BossSettings &
  // How often an idle worker looks for a job. pg-boss decides when not given.
  Readonly<{ pollingSeconds?: number }>;

export type PgBossJobQueue = JobQueue &
  // Stops its workers and runs, which take no more jobs, and disconnects. A job
  // in progress is waited for: a run's until it ends or expires, a worker's for
  // 30 seconds, after which it counts as failed.
  Readonly<{ close: () => Promise<void> }>;

export function createPgBossJobQueue({ pollingSeconds, ...settings }: Settings): PgBossJobQueue {
  const boss = createBoss(settings);
  // pg-boss refuses an interval that is named and left empty.
  const polling = pollingSeconds === undefined ? {} : { pollingIntervalSeconds: pollingSeconds };
  let closed = false;
  // The runs of due jobs still going.
  const runs = new Set<Promise<void>>();
  // Connects on first use. A failed start is tried again on the next.
  const started = async () => {
    if (closed) throw new Error("The job queue is closed");
    return boss.start();
  };

  return {
    async enqueue(context, queue, data, options) {
      await started();
      await boss.send(queue, data, {
        // The job is written on the caller's transaction, which must be open.
        db: fromDrizzle(sessionOf(context), sql),
        startAfter: options?.runAfter,
      });
    },
    async work(handlers) {
      const queues = servedQueues(handlers);
      await loadQueues(await started(), queues);
      const serve = async <Name extends QueueName>(queue: Name) => ({
        queue,
        id: await boss.work(
          queue,
          { ...polling, includeMetadata: true },
          async ([job]: JobWithMetadata<JobData[Name]>[]) => handle(queue, handlers, job),
        ),
      });
      const workers = await Promise.all(queues.map(serve));
      return {
        stop: async () => {
          await Promise.all(
            workers.map(({ queue, id }) => boss.offWork(queue, { id, wait: true })),
          );
        },
      };
    },
    async drain(handlers, deadline) {
      const until = timeOf(deadline, "deadline");
      const over = () => closed || Date.now() >= until;
      const run = (async () => {
        await loadQueues(await started(), servedQueues(handlers));
        await runDue(boss, handlers, over);
      })();
      runs.add(run);
      try {
        await run;
      } finally {
        runs.delete(run);
      }
    },
    async close() {
      closed = true;
      // Stops the workers, but stays connected for the runs still going.
      await boss.stop({ close: false });
      await Promise.allSettled(runs);
      await boss.stop();
    },
  };
}
