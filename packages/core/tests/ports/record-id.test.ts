// What is taken for a record's ID.
import { describe, expect, it } from "vitest";
import { isRecordId } from "../../src";

describe("a record ID", () => {
  it("is what the database makes", () => {
    expect(isRecordId("3f2b1c9e-8d4a-4e6f-9a2b-1c3d5e7f9a0b")).toBe(true);
  });

  it.each([
    "",
    "1",
    "not an id",
    "3f2b1c9e-8d4a-4e6f-9a2b-1c3d5e7f9a0b ",
    "1; DROP TABLE placement",
  ])("is not %j", (value) => {
    expect(isRecordId(value)).toBe(false);
  });
});
