// What the database itself guarantees about the Host conditions, and agreements
// to them.
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { conditionsVersion } from "../../../src/schema/organisation";
import { isNeverRewritten } from "./kept";
import { migratedDatabase } from "./migrated";
import { addAgreement, addConditions, CONDITIONS } from "./organisation-rows";

const database = migratedDatabase();

const conditions = (values: Parameters<typeof addConditions>[1] = {}) =>
  database.refusal((session) => addConditions(session, values));

describe("conditions_version", () => {
  it("is not current until said to be", async () => {
    const saved = await database.write((session) => addConditions(session));
    expect(saved).toMatchObject({ isCurrent: false, version: 1 });
    expect(saved.publishedAt).toBeInstanceOf(Date);
  });

  it("has one version current at most, and any number that are not", async () => {
    await expect(conditions({ isCurrent: true })).resolves.toBe("accepted");
    await expect(conditions()).resolves.toBe("accepted");
    await expect(conditions()).resolves.toBe("accepted");
    await expect(conditions({ isCurrent: true })).resolves.toBe("conditions_version_one_current");
  });

  it.each([
    ["a label", { label: " \n\t" }, "conditions_version_label_written"],
    ["words", { bodyMarkdown: "" }, "conditions_version_body_written"],
  ])("needs %s", async (_, values, constraint) => {
    await expect(conditions(values)).resolves.toBe(constraint);
  });

  it.each([
    "label = 'Reworded'",
    "body_markdown = 'Reworded'",
    "published_at = now() + interval '1 day'",
    "id = gen_random_uuid()",
  ])("never changes what was agreed to: %s", async (change) => {
    await database.write((session) => addConditions(session));
    await expect(query(database.url(), `UPDATE conditions_version SET ${change}`)).rejects.toThrow(
      "the words of a conditions version never change",
    );
    expect(await query(database.url(), "SELECT label FROM conditions_version")).toEqual([
      { label: CONDITIONS.label },
    ]);
  });

  it("can be made current, and no longer so", async () => {
    await database.write((session) => addConditions(session));
    for (const isCurrent of [true, false]) {
      await expect(
        database.refusal((s) =>
          s.update(conditionsVersion).set({ isCurrent, version: sql`version + 1` }),
        ),
      ).resolves.toBe("accepted");
    }
  });
});

describe("host_agreement", () => {
  const signed = async (values: Partial<Parameters<typeof addAgreement>[1]> = {}) => {
    const { id: signedByUserId } = await database.addUser();
    return database.refusal((session) => addAgreement(session, { signedByUserId, ...values }));
  };

  it("keeps one agreement of an organisation to a version", async () => {
    const { id: signedByUserId } = await database.addUser();
    const first = await database.write((s) => addAgreement(s, { signedByUserId }));
    const { organisationId, conditionsVersionId } = first;
    const sign = (values: Partial<Parameters<typeof addAgreement>[1]>) =>
      database.refusal((s) => addAgreement(s, { signedByUserId, ...values }));
    // A newer version, and another organisation.
    await expect(sign({ organisationId })).resolves.toBe("accepted");
    await expect(sign({ conditionsVersionId })).resolves.toBe("accepted");
    await expect(sign({ organisationId, conditionsVersionId })).resolves.toBe(
      "host_agreement_once",
    );
  });

  it.each([
    ["a signatory", { signatoryName: "  " }, "host_agreement_signatory_written"],
    ["the acknowledgement", { acknowledged: false }, "host_agreement_acknowledged"],
  ])("needs %s", async (_, values, constraint) => {
    await expect(signed(values)).resolves.toBe(constraint);
  });

  it.each([
    ["organisationId", "host_agreement_organisation_id_organisation_id_fk"],
    ["conditionsVersionId", "host_agreement_conditions_version_id_conditions_version_id_fk"],
  ])("needs the %s it names to exist", async (column, constraint) => {
    await expect(signed({ [column]: "00000000-0000-4000-8000-000000000001" })).resolves.toBe(
      constraint,
    );
  });

  it("keeps its organisation and its conditions from being removed", async () => {
    await signed();
    await expect(database.refusal((session) => session.delete(conditionsVersion))).resolves.toBe(
      "host_agreement_conditions_version_id_conditions_version_id_fk",
    );
    await expect(query(database.url(), "TRUNCATE conditions_version CASCADE")).rejects.toThrow(
      "never changed or removed",
    );
  });

  isNeverRewritten(database, {
    name: "host_agreement",
    column: "signatory_name",
    holds: "A Signatory",
    save: async () => {
      const { id: signedByUserId } = await database.addUser();
      return database.write((session) => addAgreement(session, { signedByUserId }));
    },
  });
});
