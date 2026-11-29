// The one way to change a row that carries a version (docs/03): the write is
// made only if nobody has changed the row since it was read.
import { StaleWriteError } from "@travelkind/core";
import { and, eq, sql, type InferSelectModel } from "drizzle-orm";
import type { PgColumn, PgTable, PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { Session } from "./transaction";

type Versioned = PgTable & {
  id: PgColumn;
  createdAt: PgColumn;
  updatedAt: PgColumn;
  version: PgColumn;
};

// What this function keeps for itself, or never changes.
type Kept = "id" | "createdAt" | "updatedAt" | "version";

type Change<Table extends Versioned> = Readonly<{
  id: string;
  // The version the change was based on.
  readVersion: number;
  values: Omit<PgUpdateSetSource<Table>, Kept>;
}>;

export async function updateVersioned<Table extends Versioned>(
  session: Session,
  table: Table,
  { id, readVersion, values }: Change<Table>,
): Promise<InferSelectModel<Table>> {
  const rows = await session
    .update(table)
    // An undefined column is left out of the statement.
    .set({
      ...values,
      id: undefined,
      createdAt: undefined,
      version: readVersion + 1,
      updatedAt: sql`now()`,
    })
    .where(and(eq(table.id, id), eq(table.version, readVersion)))
    .returning();
  const [changed] = rows as InferSelectModel<Table>[];
  if (!changed) throw new StaleWriteError();
  return changed;
}
