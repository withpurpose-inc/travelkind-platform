// A form with its terms in it (docs/03 §4).
import { describe, expect, it } from "vitest";
import { currentForm, fieldsOf, withTerms } from "../../src";
import { term } from "./memory";

const optionsOf = (form: ReturnType<typeof currentForm>) =>
  fieldsOf(form).find(({ key }) => key === "expertise")?.options;

describe("putting terms into a form", () => {
  it("offers the terms of the kind a field takes its choices from, retired ones marked", () => {
    const form = withTerms(currentForm("placement"), {
      expertise: [term(), term({ key: "water", label: "Water", retired: true })],
    });
    expect(optionsOf(form)).toEqual([
      { key: "health", label: "Health", retired: false },
      { key: "water", label: "Water", retired: true },
    ]);
  });

  it("offers nothing where the kind has no list given, and leaves other fields as they are", () => {
    const base = currentForm("placement");
    const form = withTerms(base, {});
    expect(optionsOf(form)).toEqual([]);
    const titles = (each: typeof base) => fieldsOf(each).find(({ key }) => key === "title");
    expect(titles(form)).toEqual(titles(base));
  });
});
