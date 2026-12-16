// A form as people are shown it: the wording Admin set, and the terms in it.
import { describe, expect, it } from "vitest";
import { currentForm, fieldsOf, formWithTerms } from "../../src";
import { term, termsMemory } from "../taxonomy/memory";
import { FIELD, FORM, SECTION, field, override, section, setUpWith } from "../wording/support";

const EXPERTISE = fieldsOf(currentForm("placement")).find(({ key }) => key === "expertise")!;
const expertiseOf = async (setUp: ReturnType<typeof setUpWith>) =>
  fieldsOf(await setUp.form("placement")).find(({ key }) => key === "expertise")!;

describe("a form as Hosts see it", () => {
  it("has its default wording where nothing was changed", async () => {
    await expect(setUpWith([], []).form("organisation_details")).resolves.toEqual(FORM);
  });

  it("has the wording Admin set, a piece at a time, and the default for the rest", async () => {
    const { form } = setUpWith(
      [
        override(section, { label: "New section" }),
        override(field, { label: "New label", guidance: "New guidance" }),
      ],
      [],
    );
    const shown = await form("organisation_details");
    expect(shown.sections[0].wording).toEqual({ ...SECTION.wording, label: "New section" });
    expect(shown.sections[0].fields[0].wording).toEqual({
      ...FIELD.wording,
      label: "New label",
      guidance: "New guidance",
    });
    // Nothing else is touched, and what the form requires is as it was.
    expect(shown.sections[1]).toEqual(FORM.sections[1]);
    expect(shown.sections[0].fields[1]).toEqual(SECTION.fields[1]);
    expect(shown.version).toBe(FORM.version);
  });

  it("keeps a prompt apart, and a section apart from a field of the same key", async () => {
    const same = { ...field, target: "section" as const, targetKey: FIELD.key };
    const { form } = setUpWith(
      [override(field, { prompt: "New prompt" }), override(same, { label: "Not a field" })],
      [],
    );
    const shown = await form("organisation_details");
    expect(shown.sections[0].fields[0].wording).toEqual({ ...FIELD.wording, prompt: "New prompt" });
    expect(shown.sections[0].wording).toEqual(SECTION.wording);
  });

  it("ignores wording for something the form has no more", async () => {
    const gone = { ...field, targetKey: "retired_field" };
    await expect(
      setUpWith([override(gone, { label: "Old" })], []).form("organisation_details"),
    ).resolves.toEqual(FORM);
  });
});

describe("a form with the terms Admin keeps", () => {
  it("offers a field the terms of its list, in the order they were added", async () => {
    const shown = await expertiseOf(
      setUpWith(
        [],
        [
          term(),
          term({ id: "00000000-0000-4000-8000-000000000002", key: "teaching", label: "Teaching" }),
        ],
      ),
    );
    expect(shown.options).toEqual([
      { key: "health", label: "Health", retired: false },
      { key: "teaching", label: "Teaching", retired: false },
    ]);
  });

  it("keeps a retired term, marked, so that the answers that chose it still read", async () => {
    const shown = await expertiseOf(setUpWith([], [term({ retired: true })]));
    expect(shown.options).toEqual([{ key: "health", label: "Health", retired: true }]);
  });

  it("offers nothing before any term is added, and leaves other fields as they are", async () => {
    const setUp = setUpWith([], []);
    expect((await expertiseOf(setUp)).options).toEqual([]);
    const placement = await setUp.form("placement");
    const others = fieldsOf(placement).filter(({ key }) => key !== "expertise");
    expect(others).toEqual(
      fieldsOf(currentForm("placement")).filter(({ key }) => key !== "expertise"),
    );
  });

  it("is the form in code, where no field takes its choices from a list", async () => {
    const { terms } = termsMemory(term());
    const none = currentForm("organisation_details");
    await expect(formWithTerms(terms, {} as never, none)).resolves.toEqual(none);
    expect(EXPERTISE.optionsFrom).toBe("expertise");
    expect(EXPERTISE.options).toBeUndefined();
  });
});
