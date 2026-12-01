// The published versions of the forms, as the database keeps them.
import { currentForm, toForm } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createFormRepository } from "../../../src/repositories/form";
import { migratedDatabase } from "../schema/migrated";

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
  const SETTLE_MS = 300;
  // Well under the time an idle connection is kept.
  const PROMPTLY_MS = 3000;
  const soon = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

  it("keeps a second publisher waiting until the first is done", async () => {
    const order: string[] = [];
    let finish = () => {};
    const held = new Promise<void>((resolve) => (finish = resolve));
    const first = database.run(async (context) => {
      await forms.lockPublishing(context);
      order.push("first in");
      await held;
      order.push("first out");
    });
    await soon();
    const second = database.run(async (context) => {
      await forms.lockPublishing(context);
      order.push("second in");
    });
    await soon();
    expect(order).toEqual(["first in"]);
    finish();
    // At once: a lock left with its connection would go only when that closed.
    await vi.waitFor(
      () => expect(order).toEqual(["first in", "first out", "second in"]),
      PROMPTLY_MS,
    );
    await Promise.all([first, second]);
  });
});
