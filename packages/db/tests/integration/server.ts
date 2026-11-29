// Each test file gets an empty database of its own on a real PostgreSQL server,
// removed afterwards. The tests never touch any other database.
import { randomBytes } from "node:crypto";
import path from "node:path";
import { Client } from "pg";
import { exampleEnv } from "../../../../tools/example-env";

// The server compose.yaml starts, unless DATABASE_URL names another.
const SERVER = process.env.DATABASE_URL ?? exampleEnv().DATABASE_URL ?? "";
export const databasePackage = path.resolve(import.meta.dirname, "../..");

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
