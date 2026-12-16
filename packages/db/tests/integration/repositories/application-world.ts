// One placement, applied to by two Volunteers, and the repository that reads them.
import type { ApplicationScope } from "@travelkind/core";
import { createApplicationRepository } from "../../../src/repositories/application";
import { addApplication, addPublishedPlacement } from "../schema/application-rows";
import { migratedDatabase } from "../schema/migrated";

export const database = migratedDatabase();
export const applications = createApplicationRepository();
export const ADMIN = { kind: "admin" } as const;
export const SENT = { status: "submitted", submittedAt: new Date("2030-01-01T00:00:00Z") } as const;

export const person = async (name: string) => (await database.addUser(`${name}@example.test`)).id;
export const find = (scope: ApplicationScope, id: string) =>
  database.run((context) => applications.find(context, scope, id));
export const list = (
  scope: ApplicationScope,
  query: Partial<{ statuses: never[]; placementId: string }> = {},
) =>
  database.run((context) => applications.list(context, scope, { limit: 50, offset: 0, ...query }));

// One has sent theirs, one has not.
export async function world() {
  const [first, second] = [await person("first"), await person("second")];
  const made = await database.write(async (session) => {
    const { placement, submission } = await addPublishedPlacement(session);
    const target = { placementId: placement.id, placementSubmissionId: submission.id };
    const sent = await addApplication(session, { volunteerId: first, ...target, ...SENT });
    const draft = await addApplication(session, { volunteerId: second, ...target });
    return { placement, sent, draft };
  });
  return {
    first,
    second,
    ...made,
    ours: { kind: "host", organisationId: made.placement.organisationId } as const,
    theirs: { kind: "host", organisationId: "00000000-0000-4000-8000-000000000009" } as const,
  };
}
