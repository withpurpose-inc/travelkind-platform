// The two ways of running jobs: once over those due, or until stopped.
import { setTimeout as wait } from "node:timers/promises";
import type { JobHandlers } from "@travelkind/core";
import { expect, vi } from "vitest";
import type { ContractCase } from "../contract";
import { CONTRACT_QUEUES, drain, drainAll, recorder, save, type JobQueueSubject } from "./subject";

const IDS = ["a", "b", "c", "d", "e"];

export const RUNNING_CASES: ReadonlyArray<ContractCase<JobQueueSubject>> = [
  {
    name: "leaves the jobs of a queue without a handler for later",
    async run(subject) {
      const { seen, handlers } = recorder();
      await save(subject, "one");
      await drainAll(subject, {});
      await drain(subject, handlers);
      expect(seen).toHaveLength(1);
    },
  },
  {
    name: "gives each job to only one of two runs at the same time",
    async run(subject) {
      const taken: string[] = [];
      const handlers: JobHandlers = {
        "email.send": async (job) => {
          taken.push(job.data.notificationId);
          await wait(10);
        },
      };
      for (const id of IDS) await save(subject, id);
      await Promise.all([drain(subject, handlers), drain(subject, handlers)]);
      await drain(subject, handlers);
      expect(taken.sort()).toEqual(IDS);
    },
  },
  {
    name: "starts no job after the deadline",
    async run(subject) {
      const { seen, handlers } = recorder();
      await save(subject, "one");
      await subject.jobs.drain(handlers, new Date(Date.now() - 1));
      expect(seen).toEqual([]);
      await drain(subject, handlers);
      expect(seen).toHaveLength(1);
    },
  },
  {
    name: "stops starting jobs once the deadline passes during a run",
    async run(subject) {
      const started: string[] = [];
      const handlers: JobHandlers = {
        "email.send": async (job) => {
          started.push(job.data.notificationId);
          await wait(subject.patienceMs);
        },
      };
      for (const id of IDS) await save(subject, id);
      // Time to start one job, which then outlasts the deadline.
      await subject.jobs.drain(handlers, new Date(Date.now() + subject.patienceMs / 2));
      expect(started.length).toBeLessThanOrEqual(1);
      // The rest were left for a later run, with time enough for them all.
      const enough = subject.patienceMs * IDS.length * 2;
      await subject.jobs.drain(handlers, new Date(Date.now() + enough));
      expect([...started].sort()).toEqual(IDS);
    },
  },
  {
    name: "handles jobs as they arrive, until stopped",
    async run(subject) {
      const { seen, handlers } = recorder();
      const worker = await subject.jobs.work(handlers);
      try {
        await save(subject, "while working");
        await vi.waitFor(() => expect(seen).toHaveLength(1), subject.patienceMs);
      } finally {
        await worker.stop();
      }
      await save(subject, "after stopping");
      await wait(subject.patienceMs);
      expect(seen).toHaveLength(1);
    },
  },
  {
    name: "keeps working after a job fails",
    async run(subject) {
      const { handlers, ids } = recorder((job) => job.data.notificationId === "bad");
      const worker = await subject.jobs.work(handlers);
      try {
        await save(subject, "bad");
        await save(subject, "good");
        // An adapter may make all the attempts at "bad" before it takes "good".
        const turns = CONTRACT_QUEUES["email.send"].attempts + 1;
        await vi.waitFor(() => expect(ids()).toContain("good"), subject.patienceMs * turns);
      } finally {
        await worker.stop();
      }
    },
  },
  {
    name: "lets the job in progress finish when stopped, and starts no more",
    async run(subject) {
      const steps: string[] = [];
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const handlers: JobHandlers = {
        "email.send": async () => {
          steps.push("started");
          await held;
          steps.push("finished");
        },
      };
      await save(subject, "first");
      await save(subject, "second");
      const worker = await subject.jobs.work(handlers);
      try {
        await vi.waitFor(() => expect(steps).toEqual(["started"]), subject.patienceMs);
        const stopped = worker.stop().then(() => steps.push("stopped"));
        await wait(subject.patienceMs);
        release();
        await stopped;
        await wait(subject.patienceMs);
        expect(steps).toEqual(["started", "finished", "stopped"]);
      } finally {
        release();
        await worker.stop();
      }
    },
  },
];
