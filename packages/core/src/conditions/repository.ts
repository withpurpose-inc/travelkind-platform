// Where the conditions are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { ConditionsDraft, ConditionsVersion } from "./model";

export interface ConditionsRepository {
  // Saves a version. One made current takes the place of the one that was.
  add(context: TransactionContext, draft: ConditionsDraft): Promise<ConditionsVersion>;
  current(context: TransactionContext): Promise<ConditionsVersion | undefined>;
  // Newest first.
  list(context: TransactionContext): Promise<ReadonlyArray<ConditionsVersion>>;
  // Makes the version current, and the one that was no longer. False when there
  // is no such version.
  makeCurrent(context: TransactionContext, id: string): Promise<boolean>;
}
