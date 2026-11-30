// `trigger` job mode: the due jobs, run because a request asks (ADR-08).
import type { JobHandlers } from "@travelkind/core";
import type { ManagedJobQueue } from "./managed-queue";

type Dependencies = Readonly<{
  jobs: ManagedJobQueue;
  handlers: JobHandlers;
  // No job is started after this long. One already started may take longer.
  runSeconds: number;
}>;

const deadlineIn = (seconds: number) => new Date(Date.now() + seconds * 1000);

// Right after a change is saved, so that its jobs don't wait for the scheduler.
export const drainSoon = ({ jobs, handlers, runSeconds }: Dependencies) =>
  jobs.drain(handlers, deadlineIn(runSeconds));

// What the scheduler's call does: maintenance, which comes out of the same time,
// and then the due jobs.
export async function triggeredRun({ jobs, handlers, runSeconds }: Dependencies): Promise<void> {
  const deadline = deadlineIn(runSeconds);
  await jobs.maintain();
  await jobs.drain(handlers, deadline);
}
