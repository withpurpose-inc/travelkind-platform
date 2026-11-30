// What the health checks ask of PostgreSQL, and how long they wait for it.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { silentServer, stallingDatabase } from "../../../../tools/silent-database";
import {
  createTestDatabase,
  otherConnections,
  type TestDatabase,
} from "../../../../tools/test-database";
import { createHealthDatabase } from "../../src";

const LIMIT_MS = 500;

let server: TestDatabase;
const closing: Array<() => Promise<void>> = [];

beforeAll(async () => {
  server = await createTestDatabase();
});
afterAll(async () => {
  // In the order made, so that a stand-in server goes before the database asking
  // it: closing that would wait on a query the server still holds.
  for (const close of closing.splice(0)) await close();
  await server.drop();
});

// A health database at the address, closed after the tests.
function open(url: string) {
  const database = createHealthDatabase({ url, answerWithinMs: LIMIT_MS });
  closing.push(database.close);
  return database;
}

// A health database that has been answered, and the way to its server, on which
// nothing passes any more.
async function openThenStall() {
  const way = await stallingDatabase(server.url);
  closing.push(way.close);
  const database = open(way.url);
  await database.ping();
  way.stall();
  return { database, way };
}

// A failed query carries why it failed as its cause.
const because = (reason: RegExp) => ({ cause: { message: expect.stringMatching(reason) } });

// How long it took to be refused, in milliseconds.
async function refusedAfter(question: Promise<void | boolean>, reason: RegExp) {
  const asked = Date.now();
  await expect(question).rejects.toMatchObject(because(reason));
  return Date.now() - asked;
}

describe("asking the database whether it answers", () => {
  it("is told so by one that does", async () => {
    await expect(open(server.url).ping()).resolves.toBeUndefined();
  });

  it("takes one connection, however many ask at once", async () => {
    const own = await createTestDatabase();
    const database = createHealthDatabase({ url: own.url, answerWithinMs: LIMIT_MS });
    try {
      await Promise.all([database.ping(), database.ping(), database.ping()]);
      expect(await otherConnections(own.url)).toHaveLength(1);
    } finally {
      await database.close();
      await own.drop();
    }
  });

  it("fails when nothing is listening", async () => {
    // Nothing listens on port 1.
    const database = open("postgresql://nobody:none@127.0.0.1:1/none");
    await expect(database.ping()).rejects.toMatchObject(because(/ECONNREFUSED/));
  });

  it("gives up on a server that never answers", async () => {
    const silent = await silentServer();
    closing.push(silent.close);
    const waited = await refusedAfter(open(silent.url).ping(), /timeout/i);
    expect(waited).toBeLessThan(LIMIT_MS * 4);
  });

  it("gives up on one that stops answering, and is answered once it is back", async () => {
    const { database, way } = await openThenStall();
    const waited = await refusedAfter(database.ping(), /timeout/i);
    expect(waited).toBeLessThan(LIMIT_MS * 4);
    // Still gone: a new connection is refused no better.
    await expect(database.ping()).rejects.toMatchObject(because(/timeout/i));
    way.resume();
    await expect(database.ping()).resolves.toBeUndefined();
  });

  it("limits the check on delivery in the same way", async () => {
    const { database } = await openThenStall();
    const waited = await refusedAfter(database.deliveries.hasQueuedFor(60), /timeout/i);
    expect(waited).toBeLessThan(LIMIT_MS * 4);
  });
});
