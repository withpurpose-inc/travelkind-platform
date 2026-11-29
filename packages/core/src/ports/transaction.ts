declare const open: unique symbol;

// A handle on one open database transaction, passed to whatever must write
// inside it. Only the database package can see what is behind it.
export type TransactionContext = Readonly<{ [open]: true }>;

export interface Transaction {
  // Runs the work as one unit: everything written through the handle is kept if
  // it succeeds, and none of it if it fails. The handle stops working when the
  // run ends. Don't start a run inside a run: it would be a separate unit.
  run<Result>(work: (context: TransactionContext) => Promise<Result>): Promise<Result>;
}
