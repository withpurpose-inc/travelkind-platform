// A form with choices: saving them, and judging them by what the field offers.
import { describe, expect, it } from "vitest";
import { findingsFor, saveSections, sectionState, toForm, type Answers } from "../../src";

const form = toForm({
  key: "application",
  version: 1,
  sections: [
    {
      key: "only",
      wording: { label: "[Only]" },
      fields: [
        {
          key: "mode",
          type: "choice",
          requiredFor: "placement_submission",
          options: [
            { key: "near", label: "[Near]" },
            { key: "old", label: "[Old]", retired: true },
          ],
          wording: { label: "[Mode]" },
        },
        {
          key: "areas",
          type: "multi_choice",
          options: [
            { key: "one", label: "[One]" },
            { key: "two", label: "[Two]" },
          ],
          wording: { label: "[Areas]" },
        },
      ],
    },
  ],
});
const [section] = form.sections;

const save = (entries: Record<string, string>, answers: Answers = {}) =>
  saveSections(form, { answers }, { version: 1, sections: ["only"], entries });

describe("saving choices", () => {
  it("keeps the key chosen and each of several", () => {
    expect(save({ mode: "\nnear", areas: "\ntwo\none" })).toEqual({
      outcome: "saved",
      answers: { mode: "near", areas: ["two", "one"] },
    });
  });

  it("empties both when nothing is picked", () => {
    expect(save({ mode: "", areas: "" }, { mode: "near", areas: ["one"] })).toEqual({
      outcome: "saved",
      answers: {},
    });
  });

  it("refuses what the field does not offer, now or any longer", () => {
    expect(save({ mode: "old", areas: "three" })).toEqual({
      outcome: "refused",
      findings: [
        { key: "mode", problem: "not_a_choice" },
        { key: "areas", problem: "not_a_choice" },
      ],
    });
  });
});

describe("a saved choice", () => {
  it("completes the section while it is offered", () => {
    expect(sectionState(section, { mode: "near" }, "placement_submission")).toBe("complete");
    expect(findingsFor(form, { mode: "near" }, "placement_submission")).toEqual([]);
  });

  it("is asked again once it is retired", () => {
    expect(sectionState(section, { mode: "old" }, "placement_submission")).toBe("in_progress");
    expect(findingsFor(form, { mode: "old" }, "placement_submission")).toEqual([
      { key: "mode", problem: "not_a_choice" },
    ]);
  });
});
