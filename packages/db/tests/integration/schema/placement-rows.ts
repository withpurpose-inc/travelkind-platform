// Rows for the tests of the tables about placements.
import { placement, placementSubmission } from "../../../src/schema/placement";
import type { Session } from "../../../src/transaction";
import { addOrganisation } from "./organisation-rows";

type Insert<Table extends { $inferInsert: object }> = Partial<Table["$inferInsert"]>;

const ANSWERED = { answers: { title: "Made-up placement" }, fieldSetVersion: 1 } as const;

export async function addPlacement(session: Session) {
  const { id: organisationId } = await addOrganisation(session);
  const [added] = await session
    .insert(placement)
    .values({ ...ANSWERED, organisationId })
    .returning();
  return added;
}

// A submission by this person, of a placement made for it unless one is named.
export async function addSubmission(
  session: Session,
  { submittedBy, ...values }: Insert<typeof placementSubmission> & { submittedBy: string },
) {
  const placementId = values.placementId ?? (await addPlacement(session)).id;
  const [added] = await session
    .insert(placementSubmission)
    .values({ ...ANSWERED, ...values, placementId, submittedBy })
    .returning();
  return added;
}
