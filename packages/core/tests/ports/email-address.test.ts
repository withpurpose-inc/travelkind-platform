import { describe, expect, it } from "vitest";
import { EMAIL_ADDRESS_LENGTH, isEmailAddress } from "../../src";

// An address of that many characters, in parts mail allows.
const long = (length: number) => {
  const start = `${"a".repeat(60)}@${"b".repeat(60)}.${"c".repeat(60)}.`;
  const end = ".test";
  return `${start}${"d".repeat(length - start.length - end.length)}${end}`;
};

describe("one email address", () => {
  it("may be as long as mail can be sent to, and no longer", () => {
    expect(EMAIL_ADDRESS_LENGTH).toBe(254);
    expect(long(EMAIL_ADDRESS_LENGTH)).toHaveLength(254);
    expect(isEmailAddress(long(EMAIL_ADDRESS_LENGTH))).toBe(true);
    expect(isEmailAddress(long(EMAIL_ADDRESS_LENGTH + 1))).toBe(false);
  });

  it.each(["person@example.test", "o'neil+news@mail.example.test"])("is %j", (text) => {
    expect(isEmailAddress(text)).toBe(true);
  });

  it.each([
    "",
    "person",
    "person@localhost",
    " person@example.test",
    "person@example.test\n",
    "one@example.test, two@example.test",
    "Person <person@example.test>",
    "josé@example.test",
  ])("is not %j", (text) => {
    expect(isEmailAddress(text)).toBe(false);
  });
});
