// A table that is history: the database refuses every statement that would
// change or remove its rows.
import { expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import type { migratedDatabase } from "./migrated";

type Table = Readonly<{
  name: string;
  // A column holding text, and what the one saved row holds there.
  column: string;
  holds: string;
  save: () => Promise<object>;
}>;

export function isNeverRewritten(
  database: ReturnType<typeof migratedDatabase>,
  { name, column, holds, save }: Table,
) {
  it.each([
    ["changed", `UPDATE ${name} SET ${column} = 'rewritten'`],
    ["removed", `DELETE FROM ${name}`],
    ["emptied", `TRUNCATE ${name}`],
    ["emptied along with its users", 'TRUNCATE "user" CASCADE'],
  ])("is never %s", async (_, statement) => {
    await save();
    await expect(query(database.url(), statement)).rejects.toThrow("never changed or removed");
    const rows = await query(database.url(), `SELECT ${column} AS kept FROM ${name}`);
    expect(rows).toEqual([{ kept: holds }]);
  });
}
