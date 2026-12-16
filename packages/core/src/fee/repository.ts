// Where the fee settings are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { FeeDraft, FeeQuote, FeeQuoteDraft, FeeSetting } from "./model";

export interface FeeRepository {
  // Saves a setting. Settings are never changed or removed.
  add(context: TransactionContext, draft: FeeDraft): Promise<FeeSetting>;
  // The one asked at the moment: the latest to take effect, of those that have.
  // Of two that take effect together, the one added last. Nothing when none has.
  current(context: TransactionContext, at: Date): Promise<FeeSetting | undefined>;
  // Every setting, the latest to take effect first.
  list(context: TransactionContext): Promise<ReadonlyArray<FeeSetting>>;
  // Saves a quote. Nothing when the application has one already: there is one for
  // each, and it is never changed or removed.
  addQuote(context: TransactionContext, draft: FeeQuoteDraft): Promise<FeeQuote | undefined>;
  quoteOf(context: TransactionContext, applicationId: string): Promise<FeeQuote | undefined>;
}
