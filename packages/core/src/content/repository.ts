// Where the editable wording is kept. packages/db implements this. Each change
// is added to the history as part of it.
import type { TransactionContext } from "../ports";
import type { Form } from "./form";
import type { ContentBlock } from "./model";

// Where the published versions of the forms are kept.
export interface FormRepository {
  // Waits until nobody else is publishing, and keeps others out until the
  // transaction ends.
  lockPublishing(context: TransactionContext): Promise<void>;
  // Every published version of the form, oldest first.
  published(context: TransactionContext, key: Form["key"]): Promise<ReadonlyArray<Form>>;
  // Refused by the data store when the version is there already.
  add(context: TransactionContext, form: Form): Promise<void>;
}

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
