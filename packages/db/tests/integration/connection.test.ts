// The pool of connections behind the transactions.
import { sql } from "drizzle-orm";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDatabase } from "../../src";
import { sessionOf } from "../../src/transaction";
import { createTestDatabase, query, type TestDatabase } from "../../../../tools/test-database";
import { silentServer } from "../../../../tools/silent-database";

let server: TestDatabase;

beforeAll(async () => {
  server = await createTestDatabase();
});

afterAll(async () => {
  await server.drop();
});

const ping = (url: string, poolSize = 2) => {
  const database = createDatabase({ url, poolSize });
  const run = () =>
    database.transaction.run(async (context) => {
      const result = await sessionOf(context).execute(sql`SELECT pg_backend_pid() AS pid`);
      return result.rows[0].pid;
    });
  return { database, run };
};

describe("database connections", () => {
  it("fail the work, not the process, when the server can't be reached", async () => {
    const { database, run } = ping("postgresql://nobody:wrong@127.0.0.1:1/none");
    await expect(run()).rejects.toThrow();
    await database.close();
  });

  it("give up on a server that never answers", async () => {
    const silent = await silentServer();
    const { database, run } = ping(silent.url);
    await expect(run()).rejects.toThrow(/timeout/i);
    await database.close();
    await silent.close();
  });

  it("recover after the server drops an idle one", async () => {
    const reported = vi.spyOn(console, "error").mockImplementation(() => {});
    const { database, run } = ping(server.url, 1);
    const first = await run();
    await query(server.url, `SELECT pg_terminate_backend(${Number(first)})`);
    await vi.waitFor(() => expect(reported).toHaveBeenCalled());
    expect(String(reported.mock.calls[0][0])).toContain("Database connection lost");
    expect(await run()).not.toBe(first);
    await database.close();
    reported.mockRestore();
  });

  it("fail the work, not the process, when one drops while in use", async () => {
    const reported = vi.spyOn(console, "error").mockImplementation(() => {});
    const { database, run } = ping(server.url, 1);
    const work = database.transaction.run(async (context) => {
      const result = await sessionOf(context).execute(sql`SELECT pg_backend_pid() AS pid`);
      await query(server.url, `SELECT pg_terminate_backend(${Number(result.rows[0].pid)})`);
      // The loss arrives while no statement is running.
      await vi.waitFor(() => expect(reported).toHaveBeenCalled());
    });
    await expect(work).rejects.toThrow();
    expect(String(reported.mock.calls[0][0])).toContain("Database connection lost");
    await expect(run()).resolves.toEqual(expect.any(Number));
    await database.close();
    reported.mockRestore();
  });

  it("are given back when a transaction can't begin", async () => {
    const { database, run } = ping(server.url, 1);
    // The first statement on the connection is BEGIN.
    const refused = vi.spyOn(Client.prototype, "query").mockImplementationOnce(() => {
      return Promise.reject(new Error("lost before it began"));
    });
    await expect(run()).rejects.toThrow();
    refused.mockRestore();
    // With one connection only, a connection kept back would leave this waiting.
    await expect(run()).resolves.toEqual(expect.any(Number));
    await database.close();
  });

  it("do not collect listeners as they are reused", async () => {
    const warned = vi.spyOn(process, "emitWarning");
    const { database, run } = ping(server.url, 1);
    for (let turn = 0; turn < 15; turn += 1) await run();
    expect(warned).not.toHaveBeenCalled();
    await database.close();
    warned.mockRestore();
  });

  it("use no more than the pool size", async () => {
    const { database, run } = ping(server.url, 1);
    const used = await Promise.all([run(), run(), run()]);
    expect(new Set(used).size).toBe(1);
    await database.close();
  });

  it("refuse work after being closed", async () => {
    const { database, run } = ping(server.url);
    await database.close();
    await expect(run()).rejects.toThrow();
  });
});
