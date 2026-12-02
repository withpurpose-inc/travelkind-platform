// What a second step being set up shows, and what is taken back of it.
import { describe, expect, it } from "vitest";
import { isSetupShown, keyOf } from "@/features/account/second-step-setup";

const SHOWN = {
  uri: "otpauth://totp/TravelKind:a%40b.test?secret=KEY123&period=30",
  backupCodes: ["a", "b"],
};

describe("what a second step being set up shows", () => {
  it("is the key an authenticator app takes by hand", () => {
    expect(keyOf(SHOWN)).toBe("KEY123");
  });

  it.each([
    ["an address with no secret", "otpauth://totp/x?period=30"],
    ["something that is no address", "not an address"],
  ])("has no key for %s", (_, uri) => {
    expect(keyOf({ ...SHOWN, uri })).toBe("");
  });
});

describe("what is taken back of what was shown", () => {
  it("is accepted as shown", () => {
    expect(isSetupShown(SHOWN)).toBe(true);
    expect(isSetupShown({ ...SHOWN, backupCodes: [] })).toBe(true);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "otpauth://totp/x"],
    ["no address", { backupCodes: ["a"] }],
    ["an address that is not an authenticator's", { ...SHOWN, uri: "javascript:alert(1)" }],
    ["an address of another kind of code", { ...SHOWN, uri: "otpauth://hotp/x?secret=A" }],
    ["no codes", { uri: SHOWN.uri }],
    ["codes that are no list", { ...SHOWN, backupCodes: "abc" }],
    ["a code that is no text", { ...SHOWN, backupCodes: ["a", 2] }],
  ])("is refused: %s", (_, given) => {
    expect(isSetupShown(given)).toBe(false);
  });
});
