import { describe, expect, it } from "vitest";
import { askedForm, currentForm, fieldsOf, type FieldDefinition } from "../../src";
import { form } from "./made-up-form";

describe("a form, as the app is given it", () => {
  it("says of every field who sees it and whether it is locked", () => {
    expect(fieldsOf(form).map(({ key, visibility, locked }) => [key, visibility, locked])).toEqual([
      ["name", "host_private", true],
      ["site", "public", false],
      ["agreed", "host_private", false],
      ["plan", "admin_only", false],
      ["constructor", "host_private", false],
    ]);
  });

  it("keeps everything else as it is written", () => {
    expect(form).toMatchObject({ key: "application", version: 3 });
    expect(form.sections.map(({ key, wording }) => [key, wording.label])).toEqual([
      ["first", "[First]"],
      ["second", "[Second]"],
    ]);
    expect(fieldsOf(form)[3]).toMatchObject({
      type: "long_text",
      requiredFor: "first_placement_submission",
      wording: { label: "[Plan]" },
    });
  });

  it("is the current definition when asked for by name", () => {
    expect(currentForm("organisation_details")).toMatchObject({
      key: "organisation_details",
      version: 1,
    });
  });
});

describe("the sections a person is shown", () => {
  it("leaves out the ones that ask nothing yet, and keeps the order of the rest", () => {
    const organisation = currentForm("organisation_details");
    const shown = askedForm(organisation).sections.map(({ key }) => key);
    expect(organisation.sections.map(({ key }) => key)).toContain("practice_commitments");
    expect(shown).not.toContain("practice_commitments");
    expect(shown).toEqual(
      organisation.sections.filter(({ fields }) => fields.length > 0).map(({ key }) => key),
    );
  });

  it("leaves a form whose sections all ask something as it is", () => {
    expect(askedForm(form)).toEqual(form);
  });
});

describe("a locked field", () => {
  // The types refuse one that nothing requires, which `pnpm typecheck` shows.
  it("is always required", () => {
    const wording = { label: "[Locked]" };
    const required: FieldDefinition = {
      key: "a",
      type: "short_text",
      locked: true,
      requiredFor: "signing",
      wording,
    };
    // @ts-expect-error Nothing says what it is required for.
    const unrequired: FieldDefinition = { key: "b", type: "short_text", locked: true, wording };
    expect([required.requiredFor, unrequired.requiredFor]).toEqual(["signing", undefined]);
  });
});
