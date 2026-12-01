// The app's pool of PostgreSQL connections, and what is built on it.
import type { Transaction } from "@travelkind/core";
import type { Pool } from "pg";
import { openPool, type ReportLoss } from "./pool";
import { createTransaction } from "./transaction";

type DatabaseSettings = Readonly<{ url: string; poolSize: number; reportLoss?: ReportLoss }>;

export type Database = Readonly<{
  transaction: Transaction;
  // For the auth adapter, which reads and writes its own tables.
  pool: Pool;
  close: () => Promise<void>;
}>;

export function createDatabase(settings: DatabaseSettings): Database {
  const { url, poolSize } = settings;
  // The limits stop work from waiting for ever to get a connection, whether the
  // server does not answer or the pool is full. They do not limit a statement
  // once it is running. Migrations use them too.
  const { pool, reportLoss } = openPool(
    { connectionString: url, max: poolSize },
    settings.reportLoss,
  );
  return {
    transaction: createTransaction(pool, reportLoss),
    pool,
    close: () => pool.end(),
  };
}
