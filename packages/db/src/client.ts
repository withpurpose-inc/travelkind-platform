// The app's pool of PostgreSQL connections, and what is built on it.
import type { Transaction } from "@travelkind/core";
import { openPool } from "./pool";
import { createTransaction } from "./transaction";

type DatabaseSettings = Readonly<{ url: string; poolSize: number }>;

export type Database = Readonly<{ transaction: Transaction; close: () => Promise<void> }>;

export function createDatabase({ url, poolSize }: DatabaseSettings): Database {
  // The limits stop work from waiting for ever to get a connection, whether the
  // server does not answer or the pool is full. They do not limit a statement
  // once it is running. Migrations use them too.
  const { pool, reportLoss } = openPool({ connectionString: url, max: poolSize });
  return {
    transaction: createTransaction(pool, reportLoss),
    close: () => pool.end(),
  };
}
