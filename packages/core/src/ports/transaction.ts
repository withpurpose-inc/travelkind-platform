declare const open: unique symbol;

// A handle on one open transaction, passed to whatever must write inside it.
// Only the transaction that made it can see what is behind it.
export type TransactionContext = Readonly<{ [open]: true }>;

export interface Transaction {
  // Runs the work as one unit: everything written through the handle is kept if
  // it succeeds, and none of it if it fails. The handle stops working when the
  // run ends. Don't start a run inside a run: it would be a separate unit.
  run<Result>(work: (context: TransactionContext) => Promise<Result>): Promise<Result>;
}

// How every implementation hands out its handles: each leads to the
// implementation's own state, and only until its work settles.
export function transactionHandles<State>() {
  const states = new WeakMap<TransactionContext, { state: State }>();
  return {
    async use<Result>(
      state: State,
      work: (context: TransactionContext) => Promise<Result>,
    ): Promise<Result> {
      // The handle carries nothing itself: it is only the key to the state.
      const context = Object.freeze({}) as TransactionContext;
      states.set(context, { state });
      try {
        return await work(context);
      } finally {
        states.delete(context);
      }
    },
    stateOf(context: TransactionContext): State {
      const found = states.get(context);
      if (!found) throw new Error("This transaction is no longer open");
      return found.state;
    },
  };
}
