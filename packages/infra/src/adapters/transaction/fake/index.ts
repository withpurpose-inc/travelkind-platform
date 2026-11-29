// An in-memory stand-in for the database's transaction, for tests.
import { transactionHandles, type Transaction, type TransactionContext } from "@travelkind/core";

type Change = () => void;

const handles = transactionHandles<Change[]>();

// For the other fakes: makes the change if, and only if, the transaction commits.
export const onCommit = (context: TransactionContext, change: Change): void => {
  handles.stateOf(context).push(change);
};

export const createFakeTransaction = (): Transaction => ({
  async run(work) {
    const changes: Change[] = [];
    const result = await handles.use(changes, work);
    for (const change of changes) change();
    return result;
  },
});
