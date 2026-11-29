// The database's transaction meets the same contract as the fake.
import { createDatabase } from "@travelkind/db";
import { sessionOf } from "@travelkind/db/transaction";
import { sql } from "drizzle-orm";
import { createTestDatabase, query } from "../../../../tools/test-database";
import { describeContract } from "../contracts/contract";
import { TRANSACTION_CASES } from "../contracts/transaction";

describeContract("the PostgreSQL transaction", TRANSACTION_CASES, async () => {
  const server = await createTestDatabase();
  await query(server.url, "CREATE TABLE entry (value text NOT NULL)");
  const database = createDatabase({ url: server.url, poolSize: 3 });
  return {
    subject: {
      transaction: database.transaction,
      write: async (context, value) => {
        await sessionOf(context).execute(sql`INSERT INTO entry (value) VALUES (${value})`);
      },
      read: async () => {
        const rows = await query<{ value: string }>(
          server.url,
          "SELECT value FROM entry ORDER BY value",
        );
        return rows.map(({ value }) => value);
      },
    },
    close: async () => {
      await database.close();
      await server.drop();
    },
  };
});
