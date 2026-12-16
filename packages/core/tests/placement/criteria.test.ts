// What a visitor's query values come to (docs/03 §2).
import { describe, expect, it } from "vitest";
import { CRITERIA_TEXT_MAX, criteriaOf, isNarrowed, offeredIn, type Offered } from "../../src";
import { FORM } from "./memory";

const OFFERED: Offered = {
  modes: [{ key: "remote", label: "Remote" }],
  expertise: [{ key: "health", label: "Health" }],
};

describe("the criteria of a search", () => {
  it("keeps what is offered, and words trimmed and closed up", () => {
    expect(
      criteriaOf(
        {
          q: "  records   and\ttraining ",
          mode: "remote",
          location: " Kenya ",
          expertise: "health",
          page: "3",
        },
        OFFERED,
      ),
    ).toEqual({
      q: "records and training",
      mode: "remote",
      location: "Kenya",
      expertise: "health",
      page: 3,
    });
  });

  it("drops what is not offered, as if it was not given", () => {
    expect(criteriaOf({ mode: "teleport", expertise: "magic" }, OFFERED)).toEqual({
      q: undefined,
      mode: undefined,
      location: undefined,
      expertise: undefined,
      page: 1,
    });
  });

  it.each([undefined, "", "   ", "\n\t"])("takes the words %j for none", (words) => {
    expect(criteriaOf({ q: words, location: words }, OFFERED)).toMatchObject({
      q: undefined,
      location: undefined,
    });
  });

  it("cuts long words, and removes control characters", () => {
    const long = criteriaOf({ q: "a".repeat(CRITERIA_TEXT_MAX + 50) }, OFFERED);
    expect(long.q).toHaveLength(CRITERIA_TEXT_MAX);
    expect(criteriaOf({ q: "one\u0000two\u001fthree" }, OFFERED).q).toBe("one two three");
  });

  it.each([
    [undefined, 1],
    ["0", 1],
    ["-2", 1],
    ["abc", 1],
    ["2.5", 1],
    ["2", 2],
    ["99999999999", 1],
  ])("reads the page %j as %i", (page, expected) => {
    expect(criteriaOf({ page }, OFFERED).page).toBe(expected);
  });

  it("says whether anything narrows the search, and the page alone does not", () => {
    expect(isNarrowed(criteriaOf({ page: "4" }, OFFERED))).toBe(false);
    for (const raw of [
      { q: "x" },
      { mode: "remote" },
      { location: "x" },
      { expertise: "health" },
    ]) {
      expect(isNarrowed(criteriaOf(raw, OFFERED))).toBe(true);
    }
  });
});

describe("what the filters offer", () => {
  it("is the choices of the form, retired ones left out", () => {
    const form = {
      ...FORM,
      sections: FORM.sections.map((section) => ({
        ...section,
        fields: section.fields.map((field) =>
          field.key === "expertise"
            ? {
                ...field,
                options: [
                  { key: "health", label: "Health" },
                  { key: "old", label: "Old", retired: true },
                ],
              }
            : field,
        ),
      })),
    };
    expect(offeredIn(form).expertise).toEqual([{ key: "health", label: "Health" }]);
    expect(offeredIn(form).modes.map(({ key }) => key)).toEqual(["remote", "in_person"]);
  });

  it("is nothing for a form without such fields", () => {
    expect(offeredIn({ ...FORM, sections: [] })).toEqual({ modes: [], expertise: [] });
  });
});
