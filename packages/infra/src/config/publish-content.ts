// Gives a database the wording it starts with, leaving anything already written
// as it is, and a copy of each version of the forms. Then works out again which
// unsigned organisations are ready to sign. Part of the release step (ADR-09).
import {
  currentForms,
  defaultEmailBlocks,
  publishForms,
  recomputeStatuses,
  VOLUNTEER_FEE_BLOCK,
  type Form,
} from "@travelkind/core";
import {
  createAuditLog,
  createContentRepository,
  createDatabase,
  createFormRepository,
  createOrganisationRepository,
} from "@travelkind/db";

// Every block a database starts with: the emails' and the placement fee note.
export const startingBlocks = () => [...defaultEmailBlocks(), VOLUNTEER_FEE_BLOCK];

// It is all one transaction, which needs one connection.
const CONNECTIONS = 1;

// Says how many blocks were added, which form versions, and how many
// organisations changed status.
export async function publishContent(url: string, forms: ReadonlyArray<Form> = currentForms()) {
  const database = createDatabase({ url, poolSize: CONNECTIONS });
  const content = createContentRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  try {
    return await database.transaction.run(async (context) => {
      let blocks = 0;
      for (const block of startingBlocks()) {
        if (await content.addDefault(context, block)) blocks += 1;
      }
      const published = await publishForms(createFormRepository(), context, forms);
      // Under the same lock as the publishing: one release at a time.
      const recomputed = await recomputeStatuses({ organisations, audit }, context, forms);
      return {
        blocks,
        forms: published.map(({ key, version }) => `${key} ${version}`),
        recomputed,
      };
    });
  } finally {
    await database.close();
  }
}
