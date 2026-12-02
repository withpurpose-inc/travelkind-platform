// Where the overrides of the wording are kept. packages/db implements this. Each
// change is added to the history as part of it.
import type { FormKey } from "../content";
import type { TransactionContext } from "../ports";
import type { WordingOverride, WordingTarget, WordingValues } from "./model";

export interface WordingRepository {
  list(context: TransactionContext, formKey: FormKey): Promise<ReadonlyArray<WordingOverride>>;
  find(context: TransactionContext, target: WordingTarget): Promise<WordingOverride | undefined>;
  // Nothing when the target has an override already. `changedBy` is empty for
  // wording that no person wrote.
  add(
    context: TransactionContext,
    target: WordingTarget,
    values: WordingValues,
    changedBy?: string,
  ): Promise<WordingOverride | undefined>;
  // Refused as a stale write when the override changed after it was read.
  change(
    context: TransactionContext,
    read: WordingOverride,
    values: WordingValues,
    changedBy: string,
  ): Promise<WordingOverride>;
}
