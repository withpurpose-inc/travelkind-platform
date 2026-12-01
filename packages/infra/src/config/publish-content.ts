// Gives a database the wording it starts with, leaving anything already written
// as it is: part of the release step (ADR-09).
import { defaultEmailBlocks } from "@travelkind/core";
import { createContentRepository, createDatabase } from "@travelkind/db";

// It is all one transaction, which needs one connection.
const CONNECTIONS = 1;

// Says how many blocks were added.
export async function publishContent(url: string): Promise<number> {
  const database = createDatabase({ url, poolSize: CONNECTIONS });
  const content = createContentRepository();
  try {
    return await database.transaction.run(async (context) => {
      let added = 0;
      for (const block of defaultEmailBlocks()) {
        if (await content.addDefault(context, block)) added += 1;
      }
      return added;
    });
  } finally {
    await database.close();
  }
}
