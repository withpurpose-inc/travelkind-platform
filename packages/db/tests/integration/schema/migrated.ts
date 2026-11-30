// A database with every migration applied, for the tests of the tables.
import type { TransactionContext } from "@travelkind/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../../tools/test-database";
import { createDatabase, type Database } from "../../../src";
import { user } from "../../../src/schema/identity";
import { sessionOf, type Session } from "../../../src/transaction";
import { runMigrate } from "../migrate-command";

export function migratedDatabase() {
  let server: TestDatabase;
  let database: Database;

  beforeAll(async () => {
    server = await createTestDatabase();
    const run = await runMigrate(server.url);
    if (run.status !== 0) throw new Error(run.output);
    database = createDatabase({ url: server.url, poolSize: 3 });
  });

  // Emptied between tests. audit_event refuses that, so its guard is set aside.
  beforeEach(async () => {
    await query(
      server.url,
      `ALTER TABLE audit_event DISABLE TRIGGER audit_event_not_emptied;
       TRUNCATE "user", field_set, audit_event, rate_limit CASCADE;
       ALTER TABLE audit_event ENABLE TRIGGER audit_event_not_emptied`,
    );
  });

  afterAll(async () => {
    await database.close();
    await server.drop();
  });

  const run = <Result>(work: (context: TransactionContext) => Promise<Result>) =>
    database.transaction.run(work);
  // One transaction, so that a refused statement leaves nothing behind.
  const write = <Result>(work: (session: Session) => Promise<Result>) =>
    run((context) => work(sessionOf(context)));

  return {
    run,
    write,
    url: () => server.url,
    // The name of the constraint, or the message, with which the database refuses.
    refusal: async <Result>(work: (session: Session) => Promise<Result>) => {
      try {
        await write(work);
      } catch (error) {
        const { cause } = error as { cause?: { constraint?: string; message: string } };
        return cause?.constraint ?? cause?.message ?? String(error);
      }
      return "accepted";
    },
    addUser: async (email = "person@example.test") => {
      const [added] = await write((session) => session.insert(user).values({ email }).returning());
      return added;
    },
    readUser: async (id: string) => {
      const [found] = await write((session) => session.select().from(user).where(eq(user.id, id)));
      return found;
    },
  };
}
