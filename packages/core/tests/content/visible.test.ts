// What of a filled form is shown, to anyone and to those who review.
import { describe, expect, it } from "vitest";
import { answeredSections, publicAnswers, publicSections, toForm } from "../../src";

const field = (key: string, visibility?: "public" | "admin_only") => ({
  key,
  type: "short_text" as const,
  visibility,
  wording: { label: `[${key}]` },
});

const form = toForm({
  key: "placement",
  version: 1,
  sections: [
    {
      key: "first",
      wording: { label: "[First]" },
      fields: [field("title", "public"), field("place", "public"), field("unsaid")],
    },
    { key: "private", wording: { label: "[Private]" }, fields: [field("note", "admin_only")] },
    { key: "empty", wording: { label: "[Empty]" }, fields: [field("later", "public")] },
  ],
});

const shown = (answers: Record<string, string>) =>
  publicSections(form, answers).map(({ key, fields }) => [
    key,
    fields.map(({ field: each, answer }) => [each.key, answer]),
  ]);

describe("what anyone may see", () => {
  it("is the public answers, in the form's order, and no section without one", () => {
    expect(
      shown({ place: "There", title: "A title", unsaid: "Hidden", note: "Hidden", later: "" }),
    ).toEqual([
      [
        "first",
        [
          ["title", "A title"],
          ["place", "There"],
        ],
      ],
      ["empty", [["later", ""]]],
    ]);
  });

  it("is nothing when only what is private is answered, or nothing is", () => {
    expect(shown({ unsaid: "Hidden", note: "Hidden" })).toEqual([]);
    expect(shown({})).toEqual([]);
  });
});

describe("what is shown to those who review", () => {
  it("is every answer, the private among them, in the form's order", () => {
    const all = answeredSections(form, { unsaid: "Seen", note: "Seen", title: "A title" });
    expect(all.map(({ key, fields }) => [key, fields.map(({ field: each }) => each.key)])).toEqual([
      ["first", ["title", "unsaid"]],
      ["private", ["note"]],
    ]);
  });

  it("is nothing when nothing is answered", () => {
    expect(answeredSections(form, {})).toEqual([]);
  });
});

describe("the answers a page may be given", () => {
  it("are those to public fields alone, by field key", () => {
    expect(
      publicAnswers(form, { title: "A", unsaid: "Hidden", note: "Hidden", place: "There" }),
    ).toEqual({
      title: "A",
      place: "There",
    });
  });

  it("are none when only what is private is answered", () => {
    expect(publicAnswers(form, { unsaid: "Hidden", note: "Hidden" })).toEqual({});
  });
});
