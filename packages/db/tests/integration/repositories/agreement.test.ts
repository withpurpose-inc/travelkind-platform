// The signatures of the Host conditions as the database keeps them.
import { describe, expect, it } from "vitest";
import { createAgreementRepository } from "../../../src/repositories/agreement";
import { hostAgreement } from "../../../src/schema/organisation";
import { addConditions, addOrganisation } from "../schema/organisation-rows";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const agreements = createAgreementRepository();

async function setUp() {
  const { id: signedByUserId } = await database.addUser();
  const organisation = await database.write((session) => addOrganisation(session));
  const conditions = await database.write((session) =>
    addConditions(session, { label: "2030 v1" }),
  );
  const draft = {
    organisationId: organisation.id,
    conditionsVersionId: conditions.id,
    signatoryName: "A. Person",
    signedByUserId,
    details: { organisation_name: "Made-up Trust" },
    detailsFormVersion: 3,
  };
  return { draft, conditions, organisation };
}
const add = (draft: Awaited<ReturnType<typeof setUp>>["draft"]) =>
  database.run((context) => agreements.add(context, draft));
const latest = (organisationId: string) =>
  database.run((context) => agreements.latest(context, organisationId));

describe("a signature", () => {
  it("is saved, and given back with the label of the version signed", async () => {
    const { draft } = await setUp();
    const saved = await add(draft);
    expect(saved).toMatchObject({
      organisationId: draft.organisationId,
      conditionsVersionId: draft.conditionsVersionId,
      conditionsLabel: "2030 v1",
      signatoryName: "A. Person",
    });
    expect(saved?.signedAt).toBeInstanceOf(Date);
    await expect(latest(draft.organisationId)).resolves.toEqual(saved);
  });

  it("is saved once for an organisation and a version", async () => {
    const { draft } = await setUp();
    await add(draft);
    await expect(add(draft)).resolves.toBeUndefined();
    const rows = await database.write((session) => session.select().from(hostAgreement));
    expect(rows).toHaveLength(1);
  });

  it("is of the latest version signed, and none for an organisation that has not", async () => {
    const { draft, organisation } = await setUp();
    await add(draft);
    const second = await database.write((session) => addConditions(session, { label: "2031 v1" }));
    await add({ ...draft, conditionsVersionId: second.id });
    await expect(latest(organisation.id)).resolves.toMatchObject({ conditionsLabel: "2031 v1" });
    await expect(latest("00000000-0000-4000-8000-000000000001")).resolves.toBeUndefined();
  });
});
