// How far a section is filled in.
import { describe, expect, it } from "vitest";
import { sectionState, progressFor, toForm } from "../../src";
import { form } from "./made-up-form";

const [first, second] = form.sections;

describe("how far a section is filled in", () => {
  it("is not started when nothing in it is answered, whatever else is", () => {
    expect(sectionState(first, {}, "signing")).toBe("not_started");
    expect(sectionState(first, { plan: "x", constructor: "y" }, "signing")).toBe("not_started");
  });

  it("is in progress when an answer is there and something signing needs is not", () => {
    expect(sectionState(first, { name: "Trust" }, "signing")).toBe("in_progress");
    expect(sectionState(first, { site: "https://example.test" }, "signing")).toBe("in_progress");
  });

  it("is complete when everything signing needs in it is answered well", () => {
    expect(sectionState(first, { name: "Trust", agreed: true }, "signing")).toBe("complete");
    expect(sectionState(second, { constructor: "A builder" }, "signing")).toBe("complete");
  });

  it("is in progress when an answer is not a good one", () => {
    expect(
      sectionState(first, { name: "Trust", agreed: true, site: "not an address" }, "signing"),
    ).toBe("in_progress");
  });

  it("takes a name every object has as no answer", () => {
    expect(sectionState(second, {}, "signing")).toBe("not_started");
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
    expect(progressFor(withExtra, {}, "signing")).toEqual({ done: 0, total: 2 });
    expect(progressFor(withExtra, { note: "x" }, "signing")).toEqual({ done: 0, total: 2 });
  });

  it("counts a section only once it is complete", () => {
    expect(progressFor(withExtra, { name: "Trust" }, "signing")).toEqual({ done: 0, total: 2 });
    expect(progressFor(withExtra, { name: "Trust", agreed: true }, "signing")).toEqual({
      done: 1,
      total: 2,
    });
    expect(
      progressFor(withExtra, { name: "Trust", agreed: true, constructor: "A builder" }, "signing"),
    ).toEqual({ done: 2, total: 2 });
  });
});

describe("another stage than signing", () => {
  const { sections } = toForm({
    key: "application",
    version: 1,
    sections: [
      {
        key: "later",
        wording: { label: "[Later]" },
        fields: [
          {
            key: "promise",
            type: "short_text",
            requiredFor: "first_placement_submission",
            wording: { label: "[Promise]" },
          },
          { key: "aside", type: "short_text", wording: { label: "[Aside]" } },
        ],
      },
    ],
  });
  const later = { ...form, sections };

  it("is what completeness and progress are judged by", () => {
    const stage = "first_placement_submission";
    expect(sectionState(sections[0], { aside: "x" }, stage)).toBe("in_progress");
    expect(sectionState(sections[0], { aside: "x" }, "signing")).toBe("complete");
    expect(progressFor(later, {}, stage)).toEqual({ done: 0, total: 1 });
    expect(progressFor(later, { promise: "Yes" }, stage)).toEqual({ done: 1, total: 1 });
  });
});
