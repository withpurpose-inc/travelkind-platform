// The organisation form as docs/03 §4 sets it out.
import { describe, expect, it } from "vitest";
import { currentForm, fieldsOf, findingsFor } from "../../src";

const organisation = currentForm("organisation_details");
const fields = fieldsOf(organisation);

describe("the organisation form", () => {
  it("asks the wireframe's questions, by section, without the income band", () => {
    const asked = organisation.sections.map(({ key, fields: its }) => [
      key,
      its.map((field) => `${field.key}:${field.type}`),
    ]);
    expect(asked).toEqual([
      [
        "organisation_and_contact",
        [
          "organisation_name:short_text",
          "country_or_region:short_text",
          "website:web_address",
          "mission:long_text",
          "main_contact:short_text",
          "contact_email:email_address",
        ],
      ],
      [
        "need_and_outcome",
        [
          "identified_need:long_text",
          "expertise_wanted:long_text",
          "intended_outcome:long_text",
          "volunteer_counterpart:short_text",
        ],
      ],
      [
        "readiness_and_ethics",
        [
          "hosting_readiness:long_text",
          "community_priorities:long_text",
          "local_learning:long_text",
          "raising_concerns:long_text",
          "safeguarding_arrangements:long_text",
          "working_languages:short_text",
        ],
      ],
      [
        "supporting_information",
        [
          "has_registration:tick_box",
          "has_safeguarding_policy:tick_box",
          "has_reference:tick_box",
          "notes:long_text",
        ],
      ],
      ["practice_commitments", []],
    ]);
  });

  it("requires six answers before signing", () => {
    expect(findingsFor(organisation, {}, "signing").map(({ key }) => key)).toEqual([
      "organisation_name",
      "country_or_region",
      "main_contact",
      "contact_email",
      "identified_need",
      "hosting_readiness",
    ]);
  });

  // R18: its questions are not supplied yet.
  it("holds nothing back from a first placement", () => {
    expect(findingsFor(organisation, {}, "first_placement_submission")).toEqual([]);
  });

  it("locks the organisation's name, and nothing else", () => {
    expect(fields.filter(({ locked }) => locked).map(({ key }) => key)).toEqual([
      "organisation_name",
    ]);
  });

  it("shows no answer beyond the organisation and TravelKind", () => {
    expect(new Set(fields.map(({ visibility }) => visibility))).toEqual(new Set(["host_private"]));
  });

  it("names each section and field once, in a form fit to be a stored name", () => {
    for (const keys of [
      organisation.sections.map(({ key }) => key),
      fields.map(({ key }) => key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length);
      for (const key of keys) expect(key).toMatch(/^[a-z]+(_[a-z]+)*$/);
    }
  });

  it("marks all guidance as TravelKind's to supply", () => {
    const guidance = [...organisation.sections, ...fields].flatMap(({ wording }) =>
      wording.guidance ? [wording.guidance] : [],
    );
    expect(guidance).toHaveLength(5);
    for (const words of guidance)
      expect(words).toMatch(/^\[Guidance — TravelKind to supply: .+\]$/);
  });

  // As the wireframe's review page and its form word them.
  it("names an answer as the review does, and asks for it as the form does", () => {
    const worded = ["contact_email", "identified_need"].map(
      (wanted) => fields.find(({ key }) => key === wanted)?.wording,
    );
    expect(worded).toEqual([
      { label: "Email", prompt: "Contact email" },
      { label: "Identified need", prompt: "What challenge or gap would you like support with?" },
    ]);
  });

  it("gives every section and field a label", () => {
    for (const { wording } of [...organisation.sections, ...fields]) {
      expect(wording.label.trim()).not.toBe("");
    }
  });
});
