import { describe, expect, it } from "vitest";
import { asciiAddress, normaliseEmail } from "../../src";

describe("an email address, as it is kept", () => {
  it("has small letters only, whichever were typed", () => {
    expect(normaliseEmail("O'Neil+News@Mail.EXAMPLE.test")).toBe("o'neil+news@mail.example.test");
  });

  it("is left as it is when it has no capitals", () => {
    expect(normaliseEmail("a.b_c-d@example.test")).toBe("a.b_c-d@example.test");
  });

  // Lower-casing the Kelvin sign gives a plain "k", which would make an address
  // of one that must be refused.
  it.each(["\u212Aate@example.test", "\u0130nci@example.test", "Jos\u00c9@example.test"])(
    "never turns a letter outside ASCII into one inside it: %j",
    (typed) => {
      const kept = normaliseEmail(typed);
      expect([...kept].filter((letter) => letter > "~")).toEqual(
        [...typed].filter((letter) => letter > "~"),
      );
    },
  );

  it("keeps spaces, for the checks that refuse them", () => {
    expect(normaliseEmail(" One@example.test ")).toBe(" one@example.test ");
  });
});

describe("an email address, as an auth provider is given it", () => {
  it("is spelled as it is kept", () => {
    expect(asciiAddress("O'Neil+News@Mail.EXAMPLE.test")).toBe("o'neil+news@mail.example.test");
  });

  // The last character of ASCII is in it, the first one after is not.
  it("may hold any character of ASCII", () => {
    expect(asciiAddress("a\x7f@example.test")).toBe("a\x7f@example.test");
  });

  it.each(["\u212Aate@example.test", "jos\u00e9@example.test", "a\x80@example.test"])(
    "is refused with a letter outside ASCII, without being repeated: %j",
    (typed) => {
      expect(() => asciiAddress(typed)).toThrow(/^The address has a letter outside ASCII$/);
    },
  );
});
