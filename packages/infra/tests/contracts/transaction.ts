// What every implementation of core's Transaction must do.
import type { Transaction, TransactionContext } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "./contract";

export type TransactionSubject = Readonly<{
  transaction: Transaction;
  // Saves a value as part of a transaction.
  write: (context: TransactionContext, value: string) => Promise<void>;
  // What has been kept, as anyone else sees it, in order of value.
  read: () => Promise<string[]>;
}>;

const CLOSED = "no longer open";

export const TRANSACTION_CASES: ReadonlyArray<ContractCase<TransactionSubject>> = [
  {
    name: "keeps everything written, and gives back the result",
    async run({ transaction, write, read }) {
      const result = await transaction.run(async (context) => {
        await write(context, "first");
        await write(context, "second");
        return "done";
      });
      expect(result).toBe("done");
      expect(await read()).toEqual(["first", "second"]);
    },
  },
  {
    name: "keeps nothing when the work fails, and passes the error on",
    async run({ transaction, write, read }) {
      const failure = new Error("changed my mind");
      const run = transaction.run(async (context) => {
        await write(context, "first");
        throw failure;
      });
      await expect(run).rejects.toBe(failure);
      expect(await read()).toEqual([]);
    },
  },
  {
    name: "shows nothing to others before it ends",
    async run({ transaction, write, read }) {
      const seen = await transaction.run(async (context) => {
        await write(context, "first");
        return read();
      });
      expect(seen).toEqual([]);
      expect(await read()).toEqual(["first"]);
    },
  },
  {
    name: "undoes only itself when another runs beside it",
    async run({ transaction, write, read }) {
      const [kept, undone] = await Promise.allSettled([
        transaction.run((context) => write(context, "kept")),
        transaction.run(async (context) => {
          await write(context, "undone");
          throw new Error("only this one");
        }),
      ]);
      expect([kept.status, undone.status]).toEqual(["fulfilled", "rejected"]);
      expect(await read()).toEqual(["kept"]);
    },
  },
  {
    name: "refuses a write after it has ended, however it ended",
    async run({ transaction, write, read }) {
      for (const fails of [false, true]) {
        const handles: TransactionContext[] = [];
        await transaction
          .run(async (context) => {
            handles.push(context);
            if (fails) throw new Error("undo");
          })
          .catch(() => undefined);
        await expect(write(handles[0], "late")).rejects.toThrow(CLOSED);
      }
      expect(await read()).toEqual([]);
    },
  },
  {
    name: "refuses a handle it did not make",
    async run({ write, read }) {
      await expect(write({} as TransactionContext, "forged")).rejects.toThrow(CLOSED);
      expect(await read()).toEqual([]);
    },
  },
];
