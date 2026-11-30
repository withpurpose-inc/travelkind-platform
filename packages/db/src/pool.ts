// A pool of PostgreSQL connections, with what every one of them needs.
import { Pool, type PoolConfig } from "pg";
import limits from "./connection-limits.json";

// Told of a connection the server dropped.
export type ReportLoss = (error: Error) => void;

const toConsole: ReportLoss = (error) =>
  console.error(`Database connection lost: ${error.message}`);

export function openPool(settings: PoolConfig, reportLoss: ReportLoss = toConsole) {
  const pool = new Pool({ ...limits, ...settings });
  // The server may drop a connection, for example on a restart. The pool opens
  // another. Without a listener, losing an idle one stops the process.
  pool.on("error", reportLoss);
  return { pool, reportLoss };
}
