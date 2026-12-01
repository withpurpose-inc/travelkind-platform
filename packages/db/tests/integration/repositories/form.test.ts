// The published versions of the forms, as the database keeps them.
import { currentForm, toForm } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createFormRepository } from "../../../src/repositories/form";
import { migratedDatabase } from "../schema/migrated";
import { expectHeldBack } from "./held-back";

const database = migratedDatabase();
const forms = createFormRepository();

const ORGANISATION = currentForm("organisation_details");
const SECOND = toForm({ ...ORGANISATION, version: 2, sections: [] });

const add = (form: typeof ORGANISATION) => database.run((context) => forms.add(context, form));
const published = (key: typeof ORGANISATION.key) =>
  database.run((context) => forms.published(context, key));

describe("published forms", () => {
  it("are given back as they were added", async () => {
    await add(ORGANISATION);
    await expect(published("organisation_details")).resolves.toEqual([ORGANISATION]);
  });

  it("are listed oldest first, each form's apart", async () => {
    await add(SECOND);
    await add(ORGANISATION);
    await add({ ...SECOND, key: "application" });
    const versions = await published("organisation_details");
    expect(versions.map(({ version }) => version)).toEqual([1, 2]);
    await expect(published("placement")).resolves.toEqual([]);
  });

  it("are never replaced", async () => {
    await add(ORGANISATION);
    await expect(add({ ...ORGANISATION, sections: [] })).rejects.toMatchObject({
      cause: { constraint: "field_set_key_version_pk" },
    });
    await expect(published("organisation_details")).resolves.toEqual([ORGANISATION]);
  });
});

describe("the publishing lock", () => {
  it("keeps a second publisher waiting until the first is done", async () => {
    await expectHeldBack(database, forms.lockPublishing, forms.lockPublishing);
  });
});
