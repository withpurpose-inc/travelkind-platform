// A job exists if, and only if, the change that caused it is kept.
import { setTimeout as wait } from "node:timers/promises";
import type { TransactionContext } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import { drain, drainAll, recorder, save, type JobQueueSubject } from "./subject";

// Long enough to look for the job before it is due.
const DELAY_MS = 1500;

export const SAVING_CASES: ReadonlyArray<ContractCase<JobQueueSubject>> = [
  {
    name: "runs a saved job once, with its data",
    async run(subject) {
      const { seen, handlers } = recorder();
      await save(subject, "one");
      await drainAll(subject, handlers);
      expect(seen).toEqual([{ data: { notificationId: "one" }, lastAttempt: false }]);
    },
  },
  {
    name: "never runs a job whose transaction was undone",
    async run(subject) {
      const { seen, handlers } = recorder();
      const undone = subject.transaction.run(async (context) => {
        await subject.jobs.enqueue(context, "email.send", { notificationId: "undone" });
        throw new Error("undo");
      });
      await expect(undone).rejects.toThrow("undo");
      await drainAll(subject, handlers);
      expect(seen).toEqual([]);
    },
  },
  {
    name: "runs nothing before the transaction is committed",
    async run(subject) {
      const { seen, handlers } = recorder();
      const early = await subject.transaction.run(async (context) => {
        await subject.jobs.enqueue(context, "email.send", { notificationId: "one" });
        await drain(subject, handlers);
        return seen.length;
      });
      expect(early).toBe(0);
      await drain(subject, handlers);
      expect(seen).toHaveLength(1);
    },
  },
  {
    name: "keeps the data as it was when saved",
    async run(subject) {
      const { handlers, ids } = recorder();
      const data = { notificationId: "as saved" };
      await subject.transaction.run(async (context) => {
        await subject.jobs.enqueue(context, "email.send", data);
        data.notificationId = "changed later";
      });
      await drain(subject, handlers);
      expect(ids()).toEqual(["as saved"]);
    },
  },
  {
    name: "refuses a job saved after its transaction has ended",
    async run(subject) {
      const { seen, handlers } = recorder();
      const handles: TransactionContext[] = [];
      await subject.transaction.run(async (context) => {
        handles.push(context);
      });
      const late = subject.jobs.enqueue(handles[0], "email.send", { notificationId: "late" });
      await expect(late).rejects.toThrow();
      await drainAll(subject, handlers);
      expect(seen).toEqual([]);
    },
  },
  {
    name: "refuses a time that is not a date, as a delay or a deadline",
    async run(subject) {
      const never = new Date("never");
      const { seen, handlers } = recorder();
      await expect(save(subject, "one", { runAfter: never })).rejects.toThrow();
      await expect(subject.jobs.drain(handlers, never)).rejects.toThrow();
      await drainAll(subject, handlers);
      expect(seen).toEqual([]);
    },
  },
  {
    name: "holds a delayed job until it is due",
    async run(subject) {
      const { seen, handlers } = recorder();
      await save(subject, "later", { runAfter: new Date(Date.now() + DELAY_MS) });
      await drain(subject, handlers);
      expect(seen).toEqual([]);
      await wait(DELAY_MS + subject.patienceMs);
      await drain(subject, handlers);
      expect(seen).toHaveLength(1);
    },
  },
];
