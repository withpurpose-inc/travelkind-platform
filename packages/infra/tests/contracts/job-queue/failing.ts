// What happens to a job whose handler fails.
import type { JobHandlers } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import { drainAll, recorder, save, type JobQueueSubject } from "./subject";

export const FAILING_CASES: ReadonlyArray<ContractCase<JobQueueSubject>> = [
  {
    name: "tries a failing job until its attempts run out, marking the last",
    async run(subject) {
      const { seen, handlers } = recorder(() => true);
      await save(subject, "doomed");
      await drainAll(subject, handlers);
      expect(seen.map((job) => job.lastAttempt)).toEqual([false, false, true]);
    },
  },
  {
    name: "stops trying once an attempt succeeds",
    async run(subject) {
      const { seen, handlers } = recorder((_job, run) => run === 1);
      await save(subject, "second time");
      await drainAll(subject, handlers);
      expect(seen).toHaveLength(2);
    },
  },
  {
    name: "moves a job that ran out of attempts to the dead letter queue",
    async run(subject) {
      const dead: string[] = [];
      const handlers: JobHandlers = {
        ...recorder(() => true).handlers,
        "email.failed": async (job) => {
          dead.push(job.data.notificationId);
        },
      };
      await save(subject, "doomed");
      await drainAll(subject, handlers);
      expect(dead).toEqual(["doomed"]);
    },
  },
  {
    name: "does not let a failing job stop the others",
    async run(subject) {
      const { handlers, ids } = recorder((job) => job.data.notificationId === "bad");
      await save(subject, "bad");
      await save(subject, "good");
      await drainAll(subject, handlers);
      expect(ids()).toContain("good");
    },
  },
];
