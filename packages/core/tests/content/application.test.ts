// The application form as docs/01 §2 D and the wireframe set it out.
import { describe, expect, it } from "vitest";
import {
  currentForm,
  FIELD_TYPE_RULES,
  fieldsOf,
  findingsFor,
  progressFor,
  publicAnswers,
  publicSections,
  type Answers,
} from "../../src";
import type { PrivateFormDefinition } from "../../src/content/definition";

const application = currentForm("application");
const fields = fieldsOf(application);
const keys = (which: typeof fields) => which.map(({ key }) => key);

const COMPLETE: Answers = {
  name: "Ada Example",
  experience: "Ten years of records work.",
  availability: "Evenings and weekends.",
  motivation: "I want to help a small team.",
  placement_answer: "I would tidy the registers.",
};

describe("the application form", () => {
  it("asks the wireframe's questions in the order a volunteer meets them, on one page", () => {
    expect(
      application.sections.map(({ key, fields: its }) => [
        key,
        its.map((field) => `${field.key}:${field.type}`).join(" "),
      ]),
    ).toEqual([
      [
        "application",
        "name:short_text experience:long_text availability:long_text motivation:long_text placement_answer:long_text",
      ],
    ]);
  });

  it("requires a name, experience and availability to submit, and nothing at any other stage", () => {
    expect(findingsFor(application, {}, "application_submission")).toEqual([
      { key: "name", problem: "required" },
      { key: "experience", problem: "required" },
      { key: "availability", problem: "required" },
    ]);
    for (const stage of [
      "signing",
      "first_placement_submission",
      "placement_submission",
    ] as const) {
      expect(findingsFor(application, {}, stage)).toEqual([]);
    }
  });

  it("is complete with the required answers alone, and with every answer", () => {
    const required = Object.fromEntries(
      Object.entries(COMPLETE).filter(([key]) => !["motivation", "placement_answer"].includes(key)),
    );
    expect(findingsFor(application, required, "application_submission")).toEqual([]);
    expect(findingsFor(application, COMPLETE, "application_submission")).toEqual([]);
    expect(progressFor(application, COMPLETE, "application_submission")).toEqual({
      done: 1,
      total: 1,
    });
  });

  it("refuses an answer its field cannot hold, as the placement form does", () => {
    expect(
      findingsFor(application, { ...COMPLETE, name: "Ada\nExample" }, "application_submission"),
    ).toEqual([{ key: "name", problem: FIELD_TYPE_RULES.short_text.problem("Ada\nExample") }]);
  });

  it("relies on the name alone: the candidate lists are drawn by it", () => {
    expect(keys(fields.filter(({ locked }) => locked))).toEqual(["name"]);
  });

  it("marks the words TravelKind has yet to supply, so a check before launch can find them", () => {
    expect(application.sections[0].wording.guidance).toMatch(/^\[.*TravelKind to supply/);
    expect(fields.find(({ key }) => key === "placement_answer")?.wording.label).toMatch(
      /^\[.*TravelKind to supply/,
    );
  });
});

// What an applicant writes is read by the applicant, the Host of the placement
// and Admin: never by the public (docs/12 §7).
describe("the application's answers are never public", () => {
  it("has no public field", () => {
    expect(fields.map(({ visibility }) => visibility)).not.toContain("public");
  });

  it("gives the public none of the answers, however complete", () => {
    expect(publicAnswers(application, COMPLETE)).toEqual({});
    expect(publicSections(application, COMPLETE)).toEqual([]);
  });

  it("cannot be written with a public field: the type refuses it", () => {
    const leaky: PrivateFormDefinition = {
      key: "application",
      version: 1,
      sections: [
        {
          key: "s",
          wording: { label: "S" },
          fields: [
            {
              key: "k",
              type: "short_text",
              // @ts-expect-error a private form's field cannot be public
              visibility: "public",
              wording: { label: "K" },
            },
          ],
        },
      ],
    };
    expect(leaky.sections).toHaveLength(1);
  });
});
