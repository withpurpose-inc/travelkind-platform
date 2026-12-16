// Where the terms are kept. packages/db implements this.
import type { TaxonomyKind } from "../content";
import type { TransactionContext } from "../ports";
import type { Term, TermDraft } from "./model";

export type TermChange = Readonly<{ label: string; retired: boolean }>;

export interface TermRepository {
  // The terms of a kind in the order they were added, retired ones too.
  list(context: TransactionContext, kind: TaxonomyKind): Promise<ReadonlyArray<Term>>;
  // Nothing when the kind has a term with that key already.
  add(context: TransactionContext, draft: TermDraft, addedBy: string): Promise<Term | undefined>;
  find(context: TransactionContext, id: string): Promise<Term | undefined>;
  // Changes the term as it was read, and keeps the change. Throws StaleWriteError
  // when it is no longer as it was read.
  change(
    context: TransactionContext,
    read: Term,
    change: TermChange,
    changedBy: string,
  ): Promise<Term>;
}
