// How the tests read a code from a caught message.
import { describe, expect, it } from "vitest";
import { codeIn } from "../../../tools/mail-catcher";

describe("the code a message gives", () => {
  it("is its run of so many digits", () => {
    expect(codeIn("Your code is 042917. It works once.", 6)).toBe("042917");
  });

  // A placement's public address holds its title, which may be all digits.
  it("is never read from a link", () => {
    const notice = "[Open TravelKind]https://app.example.test/placements/review-483920-7";
    expect(codeIn(notice, 6)).toBeUndefined();
    expect(codeIn(`${notice}\n\n194706`, 6)).toBe("194706");
  });

  it("is not part of a longer or shorter number", () => {
    expect(codeIn("Reference 1234567, desk 12345.", 6)).toBeUndefined();
  });
});
