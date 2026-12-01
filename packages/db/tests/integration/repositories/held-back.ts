// Shows that one transaction waits for another to end.
import type { TransactionContext } from "@travelkind/core";
import { expect, vi } from "vitest";
import type { migratedDatabase } from "../schema/migrated";

type Database = ReturnType<typeof migratedDatabase>;
type Work = (context: TransactionContext) => Promise<void>;

// Time enough for a transaction that nothing holds back to get through.
const SETTLE_MS = 300;
// Well under the time an idle connection is kept.
const PROMPTLY_MS = 3000;
const soon = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

// Runs `second` while `first` is still open, having taken what it holds, and
// expects it to get through only once `first` has ended.
export async function expectHeldBack(database: Database, first: Work, second: Work) {
  const order: string[] = [];
  const inOrder = (...expected: string[]) =>
    vi.waitFor(() => expect(order).toEqual(expected), PROMPTLY_MS);
  let finish = () => {};
  const held = new Promise<void>((resolve) => (finish = resolve));
  const running = [
    database.run(async (context) => {
      await first(context);
      order.push("first in");
      await held;
      order.push("first out");
    }),
  ];
  try {
    await inOrder("first in");
    running.push(
      database.run(async (context) => {
        await second(context);
        order.push("second in");
      }),
    );
    await soon();
    expect(order).toEqual(["first in"]);
    finish();
    // At once: a lock left with its connection would go only when that closed.
    await inOrder("first in", "first out", "second in");
    await Promise.all(running);
  } finally {
    // Whatever failed, nothing is left holding a lock for the next test.
    finish();
    await Promise.allSettled(running);
  }
}
