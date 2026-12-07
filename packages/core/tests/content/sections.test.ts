// How far a section is filled in.
import { describe, expect, it } from "vitest";
import { sectionState, signingProgress, toForm } from "../../src";
import { form } from "./made-up-form";

const [first, second] = form.sections;

describe("how far a section is filled in", () => {
  it("is not started when nothing in it is answered, whatever else is", () => {
    expect(sectionState(first, {})).toBe("not_started");
    expect(sectionState(first, { plan: "x", constructor: "y" })).toBe("not_started");
  });

  it("is in progress when an answer is there and something signing needs is not", () => {
    expect(sectionState(first, { name: "Trust" })).toBe("in_progress");
    expect(sectionState(first, { site: "https://example.test" })).toBe("in_progress");
  });

  it("is complete when everything signing needs in it is answered well", () => {
    expect(sectionState(first, { name: "Trust", agreed: true })).toBe("complete");
    expect(sectionState(second, { constructor: "A builder" })).toBe("complete");
  });

  it("is in progress when an answer is not a good one", () => {
    expect(sectionState(first, { name: "Trust", agreed: true, site: "not an address" })).toBe(
      "in_progress",
    );
  });

  it("takes a name every object has as no answer", () => {
    expect(sectionState(second, {})).toBe("not_started");
  });
});

describe("how far the form is filled in for signing", () => {
  // The made-up form, and a section that signing needs nothing of.
  const withExtra = {
    ...form,
    sections: [
      ...form.sections,
      ...toForm({
        key: "application",
        version: 1,
        sections: [
          {
            key: "extra",
            wording: { label: "[Extra]" },
            fields: [{ key: "note", type: "short_text", wording: { label: "[Note]" } }],
          },
        ],
      }).sections,
    ],
  };

  it("counts only the sections signing needs something of", () => {
    expect(signingProgress(withExtra, {})).toEqual({ done: 0, total: 2 });
    expect(signingProgress(withExtra, { note: "x" })).toEqual({ done: 0, total: 2 });
  });

  it("counts a section only once it is complete", () => {
    expect(signingProgress(withExtra, { name: "Trust" })).toEqual({ done: 0, total: 2 });
    expect(signingProgress(withExtra, { name: "Trust", agreed: true })).toEqual({
      done: 1,
      total: 2,
    });
    expect(
      signingProgress(withExtra, { name: "Trust", agreed: true, constructor: "A builder" }),
    ).toEqual({ done: 2, total: 2 });
  });
});
