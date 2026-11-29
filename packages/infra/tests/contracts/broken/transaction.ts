// Transactions broken in one way each, to prove the contract notices.
import type { TransactionContext } from "@travelkind/core";
import { createFakeTransaction, onCommit } from "../../../src/adapters/transaction/fake";
import type { Create } from "../contract";
import type { TransactionSubject } from "../transaction";

type Parts = Partial<TransactionSubject> & { kept: string[] };

// A working in-memory subject with some of its parts replaced.
function broken(replace: (kept: string[]) => Omit<Parts, "kept">): Create<TransactionSubject> {
  return async () => {
    const kept: string[] = [];
    const subject: TransactionSubject = {
      transaction: createFakeTransaction(),
      write: async (context, value) => onCommit(context, () => kept.push(value)),
      read: async () => [...kept].sort(),
      ...replace(kept),
    };
    return { subject };
  };
}

// Writes at once, so that nothing can be undone.
const immediate = broken((kept) => ({
  write: async (_context, value) => {
    kept.push(value);
  },
}));

// One shared list of pending writes: whoever ends first decides for everyone.
const shared = broken((kept) => {
  const pending: string[] = [];
  return {
    transaction: {
      async run<Result>(work: (context: TransactionContext) => Promise<Result>) {
        try {
          const result = await work({} as TransactionContext);
          kept.push(...pending.splice(0));
          return result;
        } catch (error) {
          pending.splice(0);
          throw error;
        }
      },
    },
    write: async (_context, value) => {
      pending.push(value);
    },
  };
});

// Quietly drops a write it cannot save.
const forgiving = broken((kept) => ({
  write: async (context, value) => {
    try {
      onCommit(context, () => kept.push(value));
    } catch {
      // Nothing to say.
    }
  },
}));

// Accepts any handle, and saves at once what it does not recognise.
const trusting = broken((kept) => ({
  write: async (context, value) => {
    try {
      onCommit(context, () => kept.push(value));
    } catch {
      kept.push(value);
    }
  },
}));

const silent = broken(() => {
  const real = createFakeTransaction();
  return {
    transaction: {
      async run<Result>(work: (context: TransactionContext) => Promise<Result>) {
        await real.run(work);
        return undefined as Result;
      },
    },
  };
});

export const BROKEN_TRANSACTIONS = {
  "keeps everything written, and gives back the result": silent,
  "keeps nothing when the work fails, and passes the error on": immediate,
  "shows nothing to others before it ends": immediate,
  "undoes only itself when another runs beside it": shared,
  "refuses a write after it has ended, however it ended": forgiving,
  "refuses a handle it did not make": trusting,
};
