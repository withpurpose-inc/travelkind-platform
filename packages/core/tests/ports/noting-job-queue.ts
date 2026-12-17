// A job queue that only takes note of what is saved on it: for tests of what
// queues a job, which is never run.
import { vi } from "vitest";
import type { JobQueue } from "../../src";

export function notingJobQueue() {
  const enqueue = vi.fn<JobQueue["enqueue"]>(async () => {});
  const unused = () => Promise.reject(new Error("not used"));
  const jobs: JobQueue = { enqueue, work: unused, drain: unused };
  return { jobs, enqueue };
}
