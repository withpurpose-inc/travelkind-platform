// A transaction keeps everything it wrote, or none of it.
import { sql } from "drizzle-orm";
import type { TransactionContext } from "@travelkind/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src";
import { sessionOf } from "../../src/transaction";
import { createTestDatabase, query, type TestDatabase } from "./server";

let server: TestDatabase;
let database: Database;

beforeAll(async () => {
  server = await createTestDatabase();
  await query(server.url, "CREATE TABLE entry (name text PRIMARY KEY)");
  database = createDatabase({ url: server.url, poolSize: 4 });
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

// What another connection can see.
const saved = async () => {
  const rows = await query<{ name: string }>(server.url, "SELECT name FROM entry ORDER BY name");
  return rows.map((row) => row.name);
};

describe("a transaction", () => {
  it("keeps everything and gives back the result", async () => {
    const result = await database.transaction.run(async (context) => {
      await add(context, "first");
      await add(context, "second");
      return "done";
    });
    expect(result).toBe("done");
    expect(await saved()).toEqual(["first", "second"]);
  });

  it("keeps nothing when the work throws, and passes the error on", async () => {
    const failure = new Error("changed my mind");
    const run = database.transaction.run(async (context) => {
      await add(context, "first");
      throw failure;
    });
    await expect(run).rejects.toBe(failure);
    expect(await saved()).toEqual([]);
  });

  it("keeps nothing when the database refuses a write", async () => {
    const run = database.transaction.run(async (context) => {
      await add(context, "same");
      await add(context, "same");
    });
    await expect(run).rejects.toThrow();
    expect(await saved()).toEqual([]);
  });

  it("fails even if the work hides a refused write", async () => {
    // PostgreSQL would turn the commit into a rollback without an error.
    const run = database.transaction.run(async (context) => {
      await add(context, "same");
      await add(context, "same").catch(() => undefined);
      return "saved?";
    });
    await expect(run).rejects.toThrow();
    expect(await saved()).toEqual([]);
  });

  it("shows nothing to others until it is committed", async () => {
    const seen = await database.transaction.run(async (context) => {
      await add(context, "first");
      return saved();
    });
    expect(seen).toEqual([]);
    expect(await saved()).toEqual(["first"]);
  });

  it("is undone alone when another runs at the same time", async () => {
    const [kept, undone] = await Promise.allSettled([
      database.transaction.run((context) => add(context, "kept")),
      database.transaction.run(async (context) => {
        await add(context, "undone");
        throw new Error("only this one");
      }),
    ]);
    expect(kept.status).toBe("fulfilled");
    expect(undone.status).toBe("rejected");
    expect(await saved()).toEqual(["kept"]);
  });

  it.each([
    ["committed", false],
    ["rolled back", true],
  ])("can't be written to once it has %s", async (_, fails) => {
    let handle: TransactionContext | undefined;
    await database.transaction
      .run(async (context) => {
        handle = context;
        if (fails) throw new Error("undo");
      })
      .catch(() => undefined);
    expect(handle).toBeDefined();
    expect(() => sessionOf(handle as TransactionContext)).toThrow("no longer open");
  });

  it("refuses a handle it did not make", () => {
    expect(() => sessionOf({} as TransactionContext)).toThrow("no longer open");
  });
});
