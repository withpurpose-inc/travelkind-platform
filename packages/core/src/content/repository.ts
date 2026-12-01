// Where the editable wording is kept. packages/db implements this. Each change
// is added to the history as part of it.
import type { TransactionContext } from "../ports";
import type { ContentBlock } from "./model";

export interface ContentRepository {
  find(context: TransactionContext, key: string): Promise<ContentBlock | undefined>;
  // Saves the wording a block starts with, unless the block exists: what has been
  // written there is never overwritten. Says whether it was saved.
  addDefault(
    context: TransactionContext,
    block: Readonly<{ key: string; body: string }>,
  ): Promise<boolean>;
  // Refused as a stale write when the block changed after it was read.
  change(
    context: TransactionContext,
    read: ContentBlock,
    body: string,
    changedBy: string,
  ): Promise<ContentBlock>;
}
