// Rows for the tests of the tables about applications.
import { randomUUID } from "node:crypto";
import { application } from "../../../src/schema/application";
import { user } from "../../../src/schema/identity";
import { placement } from "../../../src/schema/placement";
import type { Session } from "../../../src/transaction";
import { addPlacement, addSubmission } from "./placement-rows";
import { eq } from "drizzle-orm";

type Insert<Table extends { $inferInsert: object }> = Partial<Table["$inferInsert"]>;

// A placement that is published, and a Host member who submitted it.
export async function addPublishedPlacement(session: Session) {
  const [{ id: submittedBy }] = await session
    .insert(user)
    .values({ email: `host-${randomUUID()}@example.test` })
    .returning();
  const made = await addPlacement(session);
  const submission = await addSubmission(session, { submittedBy, placementId: made.id });
  const [published] = await session
    .update(placement)
    .set({
      status: "published",
      currentSubmissionId: submission.id,
      publishedSubmissionId: submission.id,
      slug: `placement-${made.number}`,
    })
    .where(eq(placement.id, made.id))
    .returning();
  return { placement: published, submission };
}

// A draft application by this person, to the placement named, or to a published
// one made for it.
export async function addApplication(
  session: Session,
  { volunteerId, ...values }: Insert<typeof application> & { volunteerId: string },
) {
  const { placementId, placementSubmissionId } = values;
  const target =
    placementId && placementSubmissionId
      ? { placementId, placementSubmissionId }
      : await addPublishedPlacement(session).then((made) => ({
          placementId: made.placement.id,
          placementSubmissionId: made.submission.id,
        }));
  const [added] = await session
    .insert(application)
    .values({ answers: { name: "Vee" }, fieldSetVersion: 1, ...target, ...values, volunteerId })
    .returning();
  return added;
}
