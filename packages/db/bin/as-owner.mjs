// How this package's release steps work on DATABASE_URL, with the account that
// owns the tables.
import { createRequire } from "node:module";
import pg from "pg";

const limits = createRequire(import.meta.url)("../src/connection-limits.json");

// Only one run of a step at a time: another waits here, then finds the work done.
// The lock is released when the connection closes, so DATABASE_URL must not go
// through a transaction-mode pooler, which would keep it held.
export async function asOwner(lock, work) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // One connection, because the lock belongs to it.
  const client = new pg.Client({ ...limits, connectionString: url });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [lock]);
    await work(client);
  } finally {
    await client.end();
  }
}
