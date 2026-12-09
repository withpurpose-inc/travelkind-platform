// Who sees each piece of wording, which Admin is told beside each box.
import { describe, expect, it } from "vitest";
import { AUDIENCE_OF, PARTS_OF, WORDING_PARTS } from "../../src/wording";

describe("who sees each piece of wording", () => {
  it("shares the label, which is read wherever the answer is, and keeps the rest for entry", () => {
    expect(AUDIENCE_OF).toEqual({ label: "shared", prompt: "entry", guidance: "entry" });
  });

  it("names an audience for every piece a section or a field has", () => {
    for (const parts of Object.values(PARTS_OF)) {
      for (const part of parts) expect(WORDING_PARTS).toContain(part);
    }
    expect(Object.keys(AUDIENCE_OF).sort()).toEqual([...WORDING_PARTS].sort());
  });
});
