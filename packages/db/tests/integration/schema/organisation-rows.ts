// Rows for the tests of the tables about organisations.
import { conditionsVersion, hostAgreement, organisation } from "../../../src/schema/organisation";
import type { Session } from "../../../src/transaction";

type Insert<Table extends { $inferInsert: object }> = Partial<Table["$inferInsert"]>;

const ORGANISATION = {
  status: "draft",
  details: { organisation_name: "Made-up Trust" },
  detailsFieldSetVersion: 1,
} as const;

export const CONDITIONS = { label: "[Label]", bodyMarkdown: "[Conditions]" } as const;

export async function addOrganisation(session: Session, values: Insert<typeof organisation> = {}) {
  const [added] = await session
    .insert(organisation)
    .values({ ...ORGANISATION, ...values })
    .returning();
  return added;
}

export async function addConditions(
  session: Session,
  values: Insert<typeof conditionsVersion> = {},
) {
  const [added] = await session
    .insert(conditionsVersion)
    .values({ ...CONDITIONS, ...values })
    .returning();
  return added;
}

// A signature by this person, for an organisation and conditions made for it
// unless others are named.
export async function addAgreement(
  session: Session,
  { signedByUserId, ...values }: Insert<typeof hostAgreement> & { signedByUserId: string },
) {
  const organisationId = values.organisationId ?? (await addOrganisation(session)).id;
  const conditionsVersionId = values.conditionsVersionId ?? (await addConditions(session)).id;
  const [added] = await session
    .insert(hostAgreement)
    .values({
      signatoryName: "A Signatory",
      acknowledged: true,
      details: ORGANISATION.details,
      detailsFieldSetVersion: 1,
      ...values,
      organisationId,
      conditionsVersionId,
      signedByUserId,
    })
    .returning();
  return added;
}
