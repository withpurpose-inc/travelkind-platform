// Each integration test file gets an empty database of its own on a real
// PostgreSQL server, removed afterwards. No other database is changed.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import { Client } from "pg";
import { exampleEnv } from "./example-env";

// The server compose.yaml starts, unless DATABASE_URL names another.
const SERVER = process.env.DATABASE_URL ?? exampleEnv().DATABASE_URL ?? "";

const MIGRATE = path.resolve(import.meta.dirname, "../packages/db/bin/migrate.mjs");

// Applies every migration, with the command a release runs.
export const migrate = (url: string) =>
  promisify(execFile)(process.execPath, [MIGRATE], {
    env: { ...process.env, DATABASE_URL: url },
  });

export async function query<Row extends object>(url: string, sql: string): Promise<Row[]> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const result = await client.query<Row>(sql);
    return result.rows;
  } finally {
    await client.end();
  }
}

// The connections to the database, apart from the one asking.
export const otherConnections = (url: string) =>
  query(
    url,
    `SELECT pid FROM pg_stat_activity
     WHERE datname = current_database() AND pid <> pg_backend_pid()`,
  );

// Shorter than the ten seconds a pool keeps an idle connection, so that one left
// open is still found.
const CLOSING_MS = 3000;

// The connections still there once the server has had time to end those that were
// closed: closing one returns before the server has done its part.
export async function connectionsLeft(url: string) {
  const until = Date.now() + CLOSING_MS;
  for (;;) {
    const left = await otherConnections(url);
    if (left.length === 0 || Date.now() >= until) return left;
    await setTimeout(50);
  }
}

// Whether any table of the app or its job queue holds the text, in any column.
export async function holds(url: string, text: string): Promise<boolean> {
  const tables = await query<{ name: string }>(
    url,
    `SELECT format('%I.%I', schemaname, tablename) AS name FROM pg_tables
     WHERE schemaname IN ('public', 'pgboss')`,
  );
  const found = await Promise.all(
    tables.map(({ name }) => query(url, `SELECT 1 FROM ${name} t WHERE t::text LIKE '%${text}%'`)),
  );
  return found.some((rows) => rows.length > 0);
}

export type TestDatabase = Readonly<{ url: string; drop: () => Promise<void> }>;

export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `tk_test_${randomBytes(6).toString("hex")}`;
  await query(SERVER, `CREATE DATABASE ${name}`);
  const url = new URL(SERVER);
  url.pathname = `/${name}`;
  return {
    url: url.toString(),
    drop: async () => {
      await query(SERVER, `DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}
