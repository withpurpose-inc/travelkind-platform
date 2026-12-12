// A lock on a name rather than on a row, held until the transaction ends.
import type { TransactionContext } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { sessionOf } from "./transaction";

export async function lockName(context: TransactionContext, name: string): Promise<void> {
  await sessionOf(context).execute(sql`SELECT pg_advisory_xact_lock(hashtext(${name}))`);
}
