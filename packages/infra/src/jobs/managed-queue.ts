// A job queue as the process running jobs holds it: the port, and what keeps it
// in order.
import type { JobQueue } from "@travelkind/core";

export type ManagedJobQueue = JobQueue &
  Readonly<{
    // One pass of maintenance: fails jobs that ran too long and removes those
    // that are old enough. Both modes of running jobs do this (ADR-08).
    maintain: () => Promise<void>;
    // Stops its workers and runs, which take no more jobs, and disconnects.
    close: () => Promise<void>;
  }>;
