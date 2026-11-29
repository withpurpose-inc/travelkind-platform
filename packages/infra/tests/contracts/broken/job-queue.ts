// Job queues broken in one way each, to prove the contract notices. Each is the
// fake with one thing wrong about it.
import type { Job, JobHandlers, JobQueue, QueueName, Worker } from "@travelkind/core";
import { createFakeJobQueue } from "../../../src/adapters/jobs/fake";
import { createFakeTransaction } from "../../../src/adapters/transaction/fake";
import type { Create } from "../contract";
import { CONTRACT_QUEUES, type JobQueueSubject } from "../job-queue";
import { PATIENCE_MS } from "../patience";

type Break = (real: JobQueue) => Partial<JobQueue>;

function broken(damage: Break, queues = CONTRACT_QUEUES): Create<JobQueueSubject> {
  return async () => {
    const fake = createFakeJobQueue(queues);
    // Remembered, so that a stand-in which fails to stop is stopped afterwards.
    const workers: Worker[] = [];
    const real: JobQueue = {
      ...fake,
      work: async (handlers) => {
        const worker = await fake.work(handlers);
        workers.push(worker);
        return worker;
      },
    };
    const jobs: JobQueue = { ...real, ...damage(real) };
    return {
      subject: { transaction: createFakeTransaction(), jobs, patienceMs: PATIENCE_MS },
      close: async () => {
        await Promise.all(workers.map((worker) => worker.stop()));
      },
    };
  };
}

type Run = (job: Job<"email.send">) => Promise<void>;

// Changes what happens around the email.send handler of every run.
const aroundHandler = (change: (handle: Run) => Run): Break => {
  const replace = (handlers: JobHandlers): JobHandlers => {
    const handle = handlers["email.send"];
    return handle ? { ...handlers, "email.send": change(handle) } : handlers;
  };
  return (real) => ({
    drain: (handlers, deadline) => real.drain(replace(handlers), deadline),
    work: (handlers) => real.work(replace(handlers)),
  });
};

// Saves at once, whatever becomes of the transaction.
const eager: Break = (real) => ({
  enqueue: (_context, queue, data, options) =>
    createFakeTransaction().run((own) => real.enqueue(own, queue, data, options)),
});

// Hands every job over twice.
const twice = aroundHandler((handle) => async (job) => {
  await handle(job);
  await handle(job);
});

// Passes on the object it was given, which the caller can still change.
const shares: Break = (real) => {
  let latest: Job<QueueName>["data"] | undefined;
  return {
    enqueue: (context, queue, data, options) => {
      latest = data;
      return real.enqueue(context, queue, data, options);
    },
    ...aroundHandler((handle) => (job) => handle({ ...job, data: { ...job.data, ...latest } }))(
      real,
    ),
  };
};

const ignoresDelay: Break = (real) => ({
  enqueue: (context, queue, data) => real.enqueue(context, queue, data),
});

const neverLast = aroundHandler((handle) => (job) => handle({ ...job, lastAttempt: false }));

const retriesSuccess = aroundHandler((handle) => async (job) => {
  await handle(job);
  throw new Error("treated as a failure");
});

// After one failure, swallows the jobs that follow.
const givesUp: Break = (real) => {
  let failed = false;
  return aroundHandler((handle) => async (job) => {
    if (failed) return;
    await handle(job).catch((error: Error) => {
      failed = true;
      throw error;
    });
  })(real);
};

// Takes jobs nobody asked for, and drops them.
const takesAll: Break = (real) => ({
  drain: (handlers, deadline) =>
    real.drain({ "email.send": async () => {}, ...handlers }, deadline),
});

const ignoresDeadline: Break = (real) => ({
  drain: (handlers) => real.drain(handlers, new Date(Date.now() + PATIENCE_MS)),
});

// Takes any date, and quietly does nothing with one it can't read.
const takesAnyDate: Break = (real) => ({
  enqueue: (context, queue, data) => real.enqueue(context, queue, data),
  drain: async () => {},
});

// Looks at the deadline only before the first job.
const checksOnce: Break = (real) => ({
  drain: async (handlers, deadline) => {
    if (Date.now() >= deadline.getTime()) return;
    await real.drain(handlers, new Date(Date.now() + PATIENCE_MS * 100));
  },
});

const neverStops: Break = (real) => ({
  work: async (handlers) => {
    await real.work(handlers);
    return { stop: async () => {} };
  },
});

const stopsAtOnce: Break = (real) => ({
  work: async (handlers) => {
    const worker = await real.work(handlers);
    return {
      stop: async () => {
        void worker.stop();
      },
    };
  },
});

export const BROKEN_JOB_QUEUES = {
  "runs a saved job once, with its data": broken(twice),
  "never runs a job whose transaction was undone": broken(eager),
  "runs nothing before the transaction is committed": broken(eager),
  "keeps the data as it was when saved": broken(shares),
  "refuses a job saved after its transaction has ended": broken(eager),
  "refuses a time that is not a date, as a delay or a deadline": broken(takesAnyDate),
  "holds a delayed job until it is due": broken(ignoresDelay),
  "tries a failing job until its attempts run out, marking the last": broken(neverLast),
  "stops trying once an attempt succeeds": broken(retriesSuccess),
  "moves a job that ran out of attempts to the dead letter queue": broken((real) => real, {
    ...CONTRACT_QUEUES,
    "email.send": { ...CONTRACT_QUEUES["email.send"], deadLetter: undefined },
  }),
  "does not let a failing job stop the others": broken(givesUp),
  "leaves the jobs of a queue without a handler for later": broken(takesAll),
  "gives each job to only one of two runs at the same time": broken(twice),
  "starts no job after the deadline": broken(ignoresDeadline),
  "stops starting jobs once the deadline passes during a run": broken(checksOnce),
  "keeps working after a job fails": broken(givesUp),
  "handles jobs as they arrive, until stopped": broken(neverStops),
  "lets the job in progress finish when stopped, and starts no more": broken(stopsAtOnce),
};
