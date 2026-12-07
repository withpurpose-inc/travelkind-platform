// A person's name as typed.
import { describe, expect, it } from "vitest";
import { LONGEST_NAME, typedName } from "../../src";

describe("a typed name", () => {
  it.each([
    ["Ada Obi", "Ada Obi"],
    ["  Ada \t\n  Obi  ", "Ada Obi"],
    // One name, many words, and writing that joins its letters.
    ["Sukarno", "Sukarno"],
    ["María del Carmen O’Brien-Núñez", "María del Carmen O’Brien-Núñez"],
    ["می‌نا", "می‌نا"],
    // The same letters, however the keyboard built them.
    ["José", "José"],
  ])("is kept tidied: %j", (given, name) => {
    expect(typedName(given)).toEqual({ ok: true, name });
  });

  it.each(["", "   ", "\n"])("is none when left blank: %j", (given) => {
    expect(typedName(given)).toEqual({ ok: true, name: undefined });
  });

  it("may be as long as the limit, counted in characters", () => {
    for (const letter of ["a", "𠜎"]) {
      expect(typedName(letter.repeat(LONGEST_NAME)).ok).toBe(true);
      expect(typedName(letter.repeat(LONGEST_NAME + 1))).toEqual({ ok: false });
    }
  });

  it.each(["Ada\u0000", "Ada\u007F", "Ada ‮ibo", "‏Ada", "Ada⁦"])(
    "is refused with a character that is not written: %j",
    (given) => {
      expect(typedName(given)).toEqual({ ok: false });
    },
  );
});
