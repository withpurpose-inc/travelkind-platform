// The in-memory transaction behaves as the real one must.
import { createFakeTransaction, onCommit } from "../../src/adapters/transaction/fake";
import { BROKEN_TRANSACTIONS } from "../contracts/broken/transaction";
import { describeBroken, describeContract } from "../contracts/contract";
import { TRANSACTION_CASES } from "../contracts/transaction";

describeContract("the fake transaction", TRANSACTION_CASES, async () => {
  const kept: string[] = [];
  return {
    subject: {
      transaction: createFakeTransaction(),
      write: async (context, value) => onCommit(context, () => kept.push(value)),
      read: async () => [...kept].sort(),
    },
  };
});

describeBroken("transaction", TRANSACTION_CASES, BROKEN_TRANSACTIONS);
