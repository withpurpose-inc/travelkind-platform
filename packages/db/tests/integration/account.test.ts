// Making a database account that owns nothing (docs/02 §4), under a name of the
// test's own: a server keeps its accounts after a test's database has gone.
import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../tools/test-database";
import { makeAccount } from "../../bin/make-account.mjs";

// Made up, with what would end the text of a statement.
const PASSWORD = "made-up'; --password";

let database: TestDatabase;
let name: string;

beforeEach(async () => {
  database = await createTestDatabase();
  name = `tk_test_account_${randomBytes(6).toString("hex")}`;
  await query(database.url, "CREATE TABLE kept (id serial)");
});
afterEach(async () => {
  await query(database.url, `DROP OWNED BY ${name}; DROP ROLE ${name}`);
  await database.drop();
});

async function make(password: string) {
  const client = new Client({ connectionString: database.url });
  await client.connect();
  try {
    await makeAccount(client, { name, password, schemas: ["public"] });
  } finally {
    await client.end();
  }
}

function asTheAccount(password: string, sql: string) {
  const url = new URL(database.url);
  url.username = name;
  url.password = password;
  return query(url.toString(), sql);
}

describe("a database account made for an app", () => {
  it("signs in with the password given, and uses the rows", async () => {
    await make(PASSWORD);
    const used = asTheAccount(PASSWORD, "INSERT INTO kept DEFAULT VALUES RETURNING id");
    await expect(used).resolves.toEqual([{ id: 1 }]);
  });

  it("can't drop a table", async () => {
    await make(PASSWORD);
    await expect(asTheAccount(PASSWORD, "DROP TABLE kept")).rejects.toThrow("must be owner");
  });

  it("keeps the password it was made with", async () => {
    await make(PASSWORD);
    await make("another-password");
    await expect(asTheAccount(PASSWORD, "SELECT")).resolves.toBeDefined();
    await expect(asTheAccount("another-password", "SELECT")).rejects.toThrow(
      "password authentication failed",
    );
  });
});
