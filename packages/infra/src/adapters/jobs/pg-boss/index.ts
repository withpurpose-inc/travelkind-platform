// The job queue on PostgreSQL, through pg-boss (ADR-08). The release step must
// have set it up (setup.ts).
import type { JobData, QueueName } from "@travelkind/core";
import { sessionOf } from "@travelkind/db/transaction";
import { sql } from "drizzle-orm";
import { fromDrizzle, type JobWithMetadata } from "pg-boss";
import type { ManagedJobQueue } from "../../../jobs/managed-queue";
import type { QueueSettings } from "../../../jobs/queue-settings";
import { timeOf } from "../due-time";
import { createBoss, type BossSettings } from "./boss";
import { handle, loadQueues, runDue, servedQueues } from "./run";

type Settings = BossSettings &
  Readonly<{
    // What the release step set the queues up with. Workers read from it how
    // many jobs of a queue to handle at once.
    queues: QueueSettings;
    // How often an idle worker looks for a job. pg-boss decides when not given.
    pollingSeconds?: number;
  }>;

// Closing waits for a job in progress: a run's until it ends or expires, a
// worker's for 30 seconds, after which it counts as failed.
export function createPgBossJobQueue({
  queues: configured,
  pollingSeconds,
  ...settings
}: Settings): ManagedJobQueue {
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
      const served = servedQueues(handlers);
      await loadQueues(await started(), served);
      const serve = async <Name extends QueueName>(queue: Name) => ({
        queue,
        id: await boss.work(
          queue,
          { ...polling, includeMetadata: true, localConcurrency: configured[queue].atOnce ?? 1 },
          async ([job]: JobWithMetadata<JobData[Name]>[]) => handle(queue, handlers, job),
        ),
      });
      const workers = await Promise.all(served.map(serve));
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
    async maintain() {
      await (await started()).supervise();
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
