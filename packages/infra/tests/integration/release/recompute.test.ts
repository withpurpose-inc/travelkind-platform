// What a release works out again for organisations that have not signed
// (docs/03 §4).
import { currentForms, type Form } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { publishContent } from "../../../src/config/publish-content";
import { ANSWERS, FORM, organisationApp, submission } from "../organisation-app";

const app = organisationApp();

// The next version, which requires the website before signing too.
const NEWLY_REQUIRED: Form = {
  ...FORM,
  version: FORM.version + 1,
  sections: FORM.sections.map((section) => ({
    ...section,
    fields: section.fields.map((field) =>
      field.key === "website" ? { ...field, requiredFor: "signing" as const } : field,
    ),
  })),
};

const statuses = async () => {
  const rows = await app.rows<{ name: string; status: string; saved: number }>(
    `SELECT details->>'organisation_name' AS name, status, details_field_set_version AS saved
     FROM organisation ORDER BY 1`,
  );
  return rows.map(({ name, status, saved }) => `${name}: ${status} (form ${saved})`);
};
const systemChanges = () =>
  app.rows<{ before: object; after: object }>(
    "SELECT before, after FROM audit_event WHERE actor_role = 'system'",
  );

// One organisation of each kind: ready without a website, ready with one,
// a draft, and an active one without.
async function fill() {
  const kinds = {
    Active: ANSWERS,
    Draft: {},
    Ready: ANSWERS,
    Website: { ...ANSWERS, website: "https://example.test" },
  };
  for (const [name, answers] of Object.entries(kinds)) {
    const entries = { ...answers, organisation_name: name };
    await app.save(await app.host(name.toLowerCase()), submission({ entries }));
  }
  await app.rows(
    `UPDATE organisation SET status = 'active', activated_at = now()
     WHERE details->>'organisation_name' = 'Active'`,
  );
}

const BEFORE = [
  "Active: active (form 1)",
  "Draft: draft (form 1)",
  "Ready: ready_to_sign (form 1)",
  "Website: ready_to_sign (form 1)",
];

describe("releasing a newly required field", () => {
  it("stops an unsigned organisation from signing until it is answered", async () => {
    await fill();
    expect(await statuses()).toEqual(BEFORE);
    await expect(publishContent(app.url(), [NEWLY_REQUIRED])).resolves.toMatchObject({
      recomputed: 1,
    });
    expect(await statuses()).toEqual([
      "Active: active (form 1)",
      "Draft: draft (form 1)",
      "Ready: draft (form 1)",
      "Website: ready_to_sign (form 1)",
    ]);
    expect(await systemChanges()).toEqual([
      { before: { status: "ready_to_sign" }, after: { status: "draft" } },
    ]);
  });

  it("changes nothing when the release is made again", async () => {
    await fill();
    await publishContent(app.url(), [NEWLY_REQUIRED]);
    await expect(publishContent(app.url(), [NEWLY_REQUIRED])).resolves.toMatchObject({
      recomputed: 0,
    });
    expect(await systemChanges()).toHaveLength(1);
  });

  it("gives them back what they had when the earlier build is released again", async () => {
    await fill();
    await publishContent(app.url(), [NEWLY_REQUIRED]);
    await expect(publishContent(app.url(), currentForms())).resolves.toMatchObject({
      recomputed: 1,
    });
    expect(await statuses()).toEqual(BEFORE);
  });

  it("changes no organisation when the release is refused", async () => {
    await fill();
    // Published already, as it was.
    const refused = { ...NEWLY_REQUIRED, version: FORM.version };
    await expect(publishContent(app.url(), [refused])).rejects.toThrow("raise the version");
    expect(await statuses()).toEqual(BEFORE);
    expect(await systemChanges()).toEqual([]);
  });
});
