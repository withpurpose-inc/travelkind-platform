// An in-memory job queue, for tests. It joins the fake transaction.
import { setTimeout as pause } from "node:timers/promises";
import type { JobData, JobHandlers, JobQueue, QueueName } from "@travelkind/core";
import type { QueueSettings } from "../../../jobs/queue-settings";
import { onCommit } from "../../transaction/fake";

type Waiting<Name extends QueueName = QueueName> = {
  [Queue in Name]: Readonly<{ queue: Queue; data: JobData[Queue]; due: number; failures: number }>;
}[Name];

// How long an idle worker waits before looking again.
const IDLE_PAUSE_MS = 5;

// An unreadable date compares as neither before nor after any time, so a job or
// a run would wait on it for ever.
function timeOf(date: Date, name: string): number {
  const time = date.getTime();
  if (Number.isNaN(time)) throw new RangeError(`${name} is not a date`);
  return time;
}

export function createFakeJobQueue(settings: QueueSettings): JobQueue {
  const waiting: Waiting[] = [];
  // TypeScript can't see that one queue's job is one of any queue's.
  const add = <Name extends QueueName>(job: Waiting<Name>) => {
    waiting.push(job as Waiting);
  };

  async function attempt<Name extends QueueName>(job: Waiting<Name>, handlers: JobHandlers) {
    const handler: JobHandlers[Name] = handlers[job.queue];
    const { attempts, deadLetter } = settings[job.queue];
    const failures = job.failures + 1;
    try {
      await handler?.({ data: job.data, lastAttempt: failures >= attempts });
    } catch {
      if (failures < attempts) add<Name>({ ...job, failures });
      else if (deadLetter) add({ ...job, queue: deadLetter, failures: 0 });
    }
  }

  // Takes the first due job that has a handler, so that no other run gets it.
  async function runNext(handlers: JobHandlers): Promise<boolean> {
    const index = waiting.findIndex((job) => handlers[job.queue] && job.due <= Date.now());
    if (index < 0) return false;
    const [job] = waiting.splice(index, 1);
    await attempt(job, handlers);
    return true;
  }

  return {
    async enqueue(context, queue, data, options) {
      const due = options ? timeOf(options.runAfter, "runAfter") : 0;
      const job = { queue, data: structuredClone(data), due, failures: 0 };
      onCommit(context, () => add(job));
    },
    async work(handlers) {
      let stopping = false;
      const done = (async () => {
        while (!stopping) {
          if (!(await runNext(handlers))) await pause(IDLE_PAUSE_MS);
        }
      })();
      return {
        stop: () => {
          stopping = true;
          return done;
        },
      };
    },
    async drain(handlers, deadline) {
      const until = timeOf(deadline, "deadline");
      while (Date.now() < until) {
        if (!(await runNext(handlers))) return;
      }
    },
  };
}
