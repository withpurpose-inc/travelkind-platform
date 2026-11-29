// The in-memory job queue behaves as the real one must.
import { createFakeJobQueue } from "../../src/adapters/jobs/fake";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { BROKEN_JOB_QUEUES } from "../contracts/broken/job-queue";
import { describeBroken, describeContract } from "../contracts/contract";
import { CONTRACT_QUEUES, JOB_QUEUE_CASES } from "../contracts/job-queue";
import { PATIENCE_MS } from "../contracts/patience";

describeContract("the fake job queue", JOB_QUEUE_CASES, async () => ({
  subject: {
    transaction: createFakeTransaction(),
    jobs: createFakeJobQueue(CONTRACT_QUEUES),
    patienceMs: PATIENCE_MS,
  },
}));

describeBroken("job queue", JOB_QUEUE_CASES, BROKEN_JOB_QUEUES);
