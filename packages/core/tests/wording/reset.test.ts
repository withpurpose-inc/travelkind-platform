// Resetting the wording, and the wording as Admin edits it.
import { describe, expect, it } from "vitest";
import { ADMIN } from "../organisation/memory";
import { FIELD, FORM, SECTION, field, override, section, setUp } from "./support";

describe("resetting the wording", () => {
  it("takes every piece back to the default, keeping the history, and records it", async () => {
    const { reset, rows, history, events, form } = setUp(
      override(field, { label: "A", prompt: "B", guidance: "C" }),
    );
    await expect(reset(ADMIN, { target: field, version: 1 })).resolves.toEqual({
      outcome: "changed",
    });
    const [saved] = [...rows.values()];
    expect(saved).toMatchObject({ version: 2 });
    expect([saved.label, saved.prompt, saved.guidance]).toEqual([undefined, undefined, undefined]);
    expect(history).toMatchObject([{ changedBy: ADMIN.userId }]);
    expect(events).toMatchObject([{ action: "wording.reset", entityType: "content_override" }]);
    expect((await form("organisation_details")).sections[0].fields[0].wording).toEqual(
      FIELD.wording,
    );
  });

  it("finds nothing to take back where nothing was changed", async () => {
    const { reset, rows, events } = setUp();
    await expect(reset(ADMIN, { target: field, version: 0 })).resolves.toEqual({
      outcome: "unchanged",
    });
    expect(rows.size).toBe(0);
    expect(events).toEqual([]);
  });

  it("is refused where it was based on an older version", async () => {
    const { reset, rows } = setUp(override(field, { label: "Mine", version: 2 }));
    await expect(reset(ADMIN, { target: field, version: 1 })).resolves.toEqual({
      outcome: "stale",
    });
    expect([...rows.values()]).toMatchObject([{ label: "Mine" }]);
  });

  it("finds nothing to take back for what the form has not", async () => {
    await expect(
      setUp().reset(ADMIN, { target: { ...field, targetKey: "no_such_field" }, version: 0 }),
    ).resolves.toEqual({ outcome: "none" });
  });
});

describe("the wording as Admin edits it", () => {
  it("lists every section and field with what Hosts see, the default, and the version", async () => {
    const { editable } = setUp(override(field, { label: "Changed", version: 4 }));
    const listed = await editable(ADMIN, "organisation_details");
    if (listed.outcome !== "listed") throw new Error("not listed");
    expect(listed.sections).toHaveLength(FORM.sections.length);
    expect(listed.sections.map(({ fields }) => fields.length)).toEqual(
      FORM.sections.map(({ fields }) => fields.length),
    );
    const [first] = listed.sections;
    expect(first.section).toEqual({
      target: section,
      current: SECTION.wording,
      defaults: SECTION.wording,
      version: 0,
    });
    expect(first.fields[0]).toEqual({
      target: field,
      current: { ...FIELD.wording, label: "Changed" },
      defaults: FIELD.wording,
      version: 4,
    });
    expect(first.fields[1].version).toBe(0);
  });
});
