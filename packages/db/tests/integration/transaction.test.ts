// What is particular to PostgreSQL. The behaviour every transaction shares is
// checked by the contract in packages/infra/tests.
import { sql } from "drizzle-orm";
import type { TransactionContext } from "@travelkind/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../tools/test-database";
import { createDatabase, type Database } from "../../src";
import { sessionOf } from "../../src/transaction";

let server: TestDatabase;
let database: Database;

beforeAll(async () => {
  server = await createTestDatabase();
  await query(server.url, "CREATE TABLE entry (name text PRIMARY KEY)");
  database = createDatabase({ url: server.url, poolSize: 2 });
});

beforeEach(async () => {
  await query(server.url, "TRUNCATE entry");
});

afterAll(async () => {
  await database.close();
  await server.drop();
});

const add = (context: TransactionContext, name: string) =>
  sessionOf(context).execute(sql`INSERT INTO entry (name) VALUES (${name})`);

const saved = () => query(server.url, "SELECT name FROM entry");

describe("a statement PostgreSQL refuses", () => {
  it("undoes the whole transaction", async () => {
    const run = database.transaction.run(async (context) => {
      await add(context, "same");
      await add(context, "same");
    });
    await expect(run).rejects.toThrow();
    expect(await saved()).toEqual([]);
  });

  it("fails the transaction even if the work hides it", async () => {
    // PostgreSQL would turn the commit into a rollback without an error.
    const run = database.transaction.run(async (context) => {
      await add(context, "same");
      await add(context, "same").catch(() => undefined);
      return "saved?";
    });
    await expect(run).rejects.toThrow();
    expect(await saved()).toEqual([]);
  });
});
