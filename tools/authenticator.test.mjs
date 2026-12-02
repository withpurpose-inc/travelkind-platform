// The authenticator app the tests use, against the examples RFC 6238 gives.
import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticatorCode, decodeBase32 } from "./authenticator.ts";

// The RFC's own secret, "12345678901234567890", and its codes of eight digits
// with SHA-1 at these seconds.
const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const address = (digits, period = 30) =>
  `otpauth://totp/test?secret=${SECRET}&digits=${digits}&period=${period}`;

afterEach(() => vi.useRealTimers());

describe("the code an authenticator app shows", () => {
  it.each([
    [59, "94287082"],
    [1111111109, "07081804"],
    [1234567890, "89005924"],
    [20000000000, "65353130"],
  ])("is the RFC's at second %i", (second, code) => {
    vi.useFakeTimers({ now: second * 1000 });
    expect(authenticatorCode(address(8))).toBe(code);
  });

  it("has the digits the address asks for, which the RFC's code ends", () => {
    vi.useFakeTimers({ now: 59_000 });
    expect(authenticatorCode(address(6))).toBe("287082");
  });

  it("changes with the period the address gives", () => {
    vi.useFakeTimers({ now: 59_000 });
    // Half as long a period: the second counted is twice as far on.
    expect(authenticatorCode(address(8, 15))).not.toBe("94287082");
  });

  it("is made from nothing when the address has no secret", () => {
    vi.useFakeTimers({ now: 59_000 });
    expect(authenticatorCode("otpauth://totp/test?digits=6&period=30")).toMatch(/^\d{6}$/);
  });
});

describe("the secret in an address", () => {
  it("is the bytes the letters stand for", () => {
    expect(decodeBase32(SECRET).toString()).toBe("12345678901234567890");
  });

  it("is no bytes when there are no letters", () => {
    expect(decodeBase32("")).toHaveLength(0);
  });
});
