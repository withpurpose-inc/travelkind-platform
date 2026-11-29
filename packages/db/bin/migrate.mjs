// Applies the committed migrations to DATABASE_URL: a release step (ADR-09).
// drizzle-kit's own command exits without saying why it failed, so the
// library's migrator is used. It reports the reason, and releases don't need
// the developer tool.
import { createRequire } from "node:module";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const limits = createRequire(import.meta.url)("../src/connection-limits.json");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// One connection, because the lock below belongs to it.
const client = new pg.Client({ ...limits, connectionString: url });
await client.connect();
try {
  // Only one migration runs at a time: another waits here, then finds the work
  // done. The lock is released when the connection closes, so DATABASE_URL must
  // not go through a transaction-mode pooler, which would keep it held.
  await client.query("SELECT pg_advisory_lock(hashtext('travelkind migrations'))");
  await migrate(drizzle(client), {
    migrationsFolder: path.join(import.meta.dirname, "../drizzle"),
  });
  console.log("Migrations applied.");
} finally {
  await client.end();
}
