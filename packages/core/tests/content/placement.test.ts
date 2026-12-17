// The placement form as docs/03 §4 and the wireframe set it out.
import { describe, expect, it } from "vitest";
import { currentForm, fieldsOf, findingsFor, saveSections } from "../../src";

const placement = currentForm("placement");
const fields = fieldsOf(placement);
const keys = (which: typeof fields) => which.map(({ key }) => key);

describe("the placement form", () => {
  it("asks the wireframe's questions, by section, in the order a volunteer reads them", () => {
    const asked = placement.sections.map(({ key, fields: its }) => [
      key,
      its.map((field) => `${field.key}:${field.type}`).join(" "),
    ]);
    expect(asked).toEqual([
      [
        "overview",
        "title:short_text location:short_text delivery_mode:choice short_summary:long_text expertise:multi_choice",
      ],
      ["organisation", "organisation_context:long_text"],
      [
        "need_and_contribution",
        "host_need:long_text volunteer_contribution:long_text intended_difference:long_text",
      ],
      [
        "skills",
        "essential_skills:long_text desirable_skills:long_text languages:short_text applicant_question:short_text",
      ],
      ["commitment", "timing:short_text duration:short_text handover:long_text"],
      [
        "practical_arrangements",
        "accommodation:long_text food:long_text transport:long_text equipment:long_text local_support:long_text",
      ],
      [
        "additional_information",
        "additional_checks:long_text media_description:long_text project:short_text programme:short_text",
      ],
    ]);
  });

  it("requires the wireframe's answers before a placement is submitted, and nothing before", () => {
    const missing = findingsFor(placement, {}, "placement_submission").map(({ key }) => key);
    expect(missing).toEqual([
      "title",
      "location",
      "delivery_mode",
      "short_summary",
      "host_need",
      "volunteer_contribution",
      "essential_skills",
      "timing",
      "duration",
      "accommodation",
      "food",
      "transport",
      "equipment",
      "local_support",
    ]);
    expect(findingsFor(placement, {}, "signing")).toEqual([]);
    expect(findingsFor(placement, {}, "first_placement_submission")).toEqual([]);
  });

  it("locks what the app names and finds a placement by", () => {
    expect(keys(fields.filter(({ locked }) => locked))).toEqual([
      "title",
      "location",
      "delivery_mode",
    ]);
  });

  it("lets a Host ask applicants one question of a single line, or none", () => {
    const save = (applicant_question: string) =>
      saveSections(
        placement,
        { answers: { applicant_question: "Before?" } },
        { version: placement.version, sections: ["skills"], entries: { applicant_question } },
      );
    expect(save("  What would you bring? ")).toEqual({
      outcome: "saved",
      answers: { applicant_question: "What would you bring?" },
    });
    expect(save("")).toEqual({ outcome: "saved", answers: {} });
    expect(save("One?\nAnd two?")).toEqual({
      outcome: "refused",
      findings: [{ key: "applicant_question", problem: "not_one_line" }],
    });
    expect(save("?".repeat(201))).toEqual({
      outcome: "refused",
      findings: [{ key: "applicant_question", problem: "too_long" }],
    });
  });

  it("shows every answer on the public page", () => {
    expect(keys(fields.filter(({ visibility }) => visibility !== "public"))).toEqual([]);
  });

  it("gives each section guidance, and each choice field something to choose", () => {
    expect(placement.sections.filter(({ wording }) => !wording.guidance)).toEqual([]);
    const choosing = fields.filter(({ type }) => type === "choice" || type === "multi_choice");
    expect(choosing.map(({ key, options }) => [key, options?.map(({ label }) => label)])).toEqual([
      ["delivery_mode", ["In person", "Remote", "Combined"]],
      // TravelKind's to supply (docs/09, S04): Admin keeps the list.
      ["expertise", undefined],
    ]);
    expect(choosing[1].optionsFrom).toBe("expertise");
  });

  it("offers nothing to a field that is not a choice", () => {
    const others = fields.filter(({ type }) => type !== "choice" && type !== "multi_choice");
    expect(others.filter(({ options }) => options)).toEqual([]);
  });
});
