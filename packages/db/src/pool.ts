// A pool of PostgreSQL connections, with what every one of them needs.
import { Pool, type PoolConfig } from "pg";
import limits from "./connection-limits.json";

export function openPool(settings: PoolConfig) {
  const pool = new Pool({ ...limits, ...settings });
  // The server may drop a connection, for example on a restart. The pool opens
  // another. Without a listener, losing an idle one stops the process.
  const reportLoss = (error: Error) => console.error(`Database connection lost: ${error.message}`);
  pool.on("error", reportLoss);
  return { pool, reportLoss };
}
