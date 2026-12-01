import { describe, expect, it } from "vitest";
import { toBeSupplied } from "../../src";

describe("wording yet to be supplied", () => {
  it("says what is missing, and who is to supply it", () => {
    expect(toBeSupplied("Body", "the email that invites an Admin")).toBe(
      "[Body — TravelKind to supply: the email that invites an Admin]",
    );
  });
});
