// The pool of PostgreSQL connections, and what is built on it.
import type { Transaction } from "@travelkind/core";
import { Pool } from "pg";
import limits from "./connection-limits.json";
import { createTransaction } from "./transaction";

export type DatabaseSettings = Readonly<{ url: string; poolSize: number }>;

export type Database = Readonly<{ transaction: Transaction; close: () => Promise<void> }>;

export function createDatabase({ url, poolSize }: DatabaseSettings): Database {
  // The limits stop work from waiting for ever to get a connection, whether the
  // server does not answer or the pool is full. They do not limit a statement
  // once it is running. Migrations use them too.
  const pool = new Pool({ ...limits, connectionString: url, max: poolSize });
  // The server may drop a connection, for example on a restart. The pool opens
  // another. Without a listener, losing an idle one stops the process.
  const reportLoss = (error: Error) => console.error(`Database connection lost: ${error.message}`);
  pool.on("error", reportLoss);
  return {
    transaction: createTransaction(pool, reportLoss),
    close: () => pool.end(),
  };
}
