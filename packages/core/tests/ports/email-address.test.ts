import { describe, expect, it } from "vitest";
import { isEmailAddress } from "../../src";

describe("one email address", () => {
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
