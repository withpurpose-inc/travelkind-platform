// Where each person's bookmarks are kept. packages/db implements this.
import type { TransactionContext } from "../ports";

// A placement as its bookmark knows it, whether or not it is still published.
export type Bookmark = Readonly<{ number: number; slug: string }>;

export interface SavedPlacementRepository {
  // Once, however often it is asked for.
  add(context: TransactionContext, userId: string, placementId: string): Promise<void>;
  // Nothing happens where there is none.
  remove(context: TransactionContext, userId: string, slug: string): Promise<void>;
  // A window of a person's own, the latest saved first.
  list(
    context: TransactionContext,
    userId: string,
    window: Readonly<{ limit: number; offset: number }>,
  ): Promise<ReadonlyArray<Bookmark>>;
  count(context: TransactionContext, userId: string): Promise<number>;
  // Which of these addresses the person has saved.
  savedAmong(
    context: TransactionContext,
    userId: string,
    slugs: ReadonlyArray<string>,
  ): Promise<ReadonlyArray<string>>;
}
