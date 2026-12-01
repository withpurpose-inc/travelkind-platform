// Gives a database the wording it starts with, leaving anything already written
// as it is, and a copy of each version of the forms: part of the release step
// (ADR-09).
import { currentForms, defaultEmailBlocks, publishForms, type Form } from "@travelkind/core";
import { createContentRepository, createDatabase, createFormRepository } from "@travelkind/db";

// It is all one transaction, which needs one connection.
const CONNECTIONS = 1;

// Says how many blocks were added, and which form versions.
export async function publishContent(url: string, forms: ReadonlyArray<Form> = currentForms()) {
  const database = createDatabase({ url, poolSize: CONNECTIONS });
  const content = createContentRepository();
  try {
    return await database.transaction.run(async (context) => {
      let blocks = 0;
      for (const block of defaultEmailBlocks()) {
        if (await content.addDefault(context, block)) blocks += 1;
      }
      const published = await publishForms(createFormRepository(), context, forms);
      return { blocks, forms: published.map(({ key, version }) => `${key} ${version}`) };
    });
  } finally {
    await database.close();
  }
}
