// `worker` job mode: handles jobs as they arrive and keeps the queue in order,
// until stopped (ADR-08).
import { setTimeout as pause } from "node:timers/promises";
import type { JobHandlers, Worker } from "@travelkind/core";
import type { ManagedJobQueue } from "./managed-queue";

type Dependencies = Readonly<{
  jobs: ManagedJobQueue;
  handlers: JobHandlers;
  maintainEveryMs: number;
  // Told of maintenance that failed. The next pass is tried all the same.
  report: (error: Error) => void;
}>;

export async function runWorker(dependencies: Dependencies): Promise<Worker> {
  const { jobs, handlers, maintainEveryMs, report } = dependencies;
  // Fails here if the queues can't be reached or were never set up.
  await jobs.work(handlers);
  const stopping = new AbortController();
  const maintenance = (async () => {
    while (!stopping.signal.aborted) {
      await jobs.maintain().catch(report);
      // Ends early, by failing, when the worker is stopped.
      await pause(maintainEveryMs, undefined, { signal: stopping.signal }).catch(() => {});
    }
  })();
  return {
    async stop() {
      stopping.abort();
      // Closing the queue stops its workers, letting jobs in progress finish.
      await Promise.all([maintenance, jobs.close()]);
    },
  };
}
