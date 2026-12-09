// What of a filled form anyone may see.
import { describe, expect, it } from "vitest";
import { publicSections, toForm } from "../../src";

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
