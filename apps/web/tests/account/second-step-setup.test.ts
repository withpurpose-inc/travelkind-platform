// What a second step being set up shows, and what is taken back of it.
import { describe, expect, it } from "vitest";
import { BACKUP_FILE, backupHref, isSetupShown, keyOf } from "@/features/account/second-step-setup";

const SHOWN = {
  uri: "otpauth://totp/TravelKind:a%40b.test?secret=KEY123&period=30",
  backupCodes: ["a", "b"],
};

describe("what a second step being set up shows", () => {
  it("is the key an authenticator app takes by hand", () => {
    expect(keyOf(SHOWN)).toBe("KEY123");
  });

  it("saves the backup codes one to a line, as a plain text file", () => {
    const href = backupHref({ ...SHOWN, backupCodes: ["ab#1", "cd 2&"] });
    const [kind, held] = href.split(",");
    expect(kind).toBe("data:text/plain;charset=utf-8");
    expect(decodeURIComponent(held)).toBe("ab#1\ncd 2&\n");
    // Nothing that would end the address early is left bare.
    expect(held).not.toMatch(/[#& ]/);
    expect(BACKUP_FILE).toMatch(/\.txt$/);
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
    // The longest address taken: 1000 characters.
    expect(isSetupShown({ ...SHOWN, uri: `otpauth://totp/${"x".repeat(985)}` })).toBe(true);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "otpauth://totp/x"],
    ["no address", { backupCodes: ["a"] }],
    ["an address that is not an authenticator's", { ...SHOWN, uri: "javascript:alert(1)" }],
    ["an address of another kind of code", { ...SHOWN, uri: "otpauth://hotp/x?secret=A" }],
    ["an address too long to draw", { ...SHOWN, uri: `otpauth://totp/${"x".repeat(986)}` }],
    ["no codes", { uri: SHOWN.uri }],
    ["codes that are no list", { ...SHOWN, backupCodes: "abc" }],
    ["a code that is no text", { ...SHOWN, backupCodes: ["a", 2] }],
  ])("is refused: %s", (_, given) => {
    expect(isSetupShown(given)).toBe(false);
  });
});
