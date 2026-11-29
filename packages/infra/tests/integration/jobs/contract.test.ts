// The pg-boss job queue meets the same contract as the fake.
import { describeContract } from "../../contracts/contract";
import { JOB_QUEUE_CASES } from "../../contracts/job-queue";
import { createQueueFixture } from "./fixture";

// A worker takes one job each time it looks, twice a second, and the retries of
// a failed job come before newer ones. This leaves time for six looks.
const PATIENCE_MS = 3000;

describeContract("the pg-boss job queue", JOB_QUEUE_CASES, async () => {
  const { transaction, jobs, close } = await createQueueFixture();
  return { subject: { transaction, jobs, patienceMs: PATIENCE_MS }, close };
});
