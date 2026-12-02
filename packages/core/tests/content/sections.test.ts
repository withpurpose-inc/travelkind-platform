// How far a section is filled in.
import { describe, expect, it } from "vitest";
import { sectionState } from "../../src";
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
