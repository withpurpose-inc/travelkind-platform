// Gives a database the wording it starts with, leaving anything already written
// as it is, and a copy of each version of the forms. Then works out again which
// unsigned organisations are ready to sign, and what each published placement is
// searched by. Part of the release step (ADR-09).
import {
  currentForms,
  defaultEmailBlocks,
  publishForms,
  recomputeStatuses,
  reindexListings,
  VOLUNTEER_FEE_BLOCK,
  type Form,
} from "@travelkind/core";
import {
  createAuditLog,
  createContentRepository,
  createDatabase,
  createFormRepository,
  createOrganisationRepository,
  createPlacementRepository,
} from "@travelkind/db";

// Every block a database starts with: the emails' and the placement fee note.
export const startingBlocks = () => [...defaultEmailBlocks(), VOLUNTEER_FEE_BLOCK];

// It is all one transaction, which needs one connection.
const CONNECTIONS = 1;

// Says how many blocks were added, which form versions, how many organisations
// changed status and how many placements were listed for the search.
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
      // What a visitor finds each live placement by, made again from the forms as
      // they now are: placements published before it was made are found too.
      const placementForm = forms.find(({ key }) => key === "placement");
      const listed = placementForm
        ? await reindexListings(createPlacementRepository(), context, placementForm)
        : 0;
      return {
        blocks,
        listed,
        forms: published.map(({ key, version }) => `${key} ${version}`),
        recomputed,
      };
    });
  } finally {
    await database.close();
  }
}
