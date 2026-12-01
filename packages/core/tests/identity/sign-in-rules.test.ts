import { describe, expect, it } from "vitest";
import { SECOND_STEP, SIGN_IN_CODE, signInSeconds, type Role } from "../../src";

const TWELVE_HOURS = 12 * 60 * 60;
const THIRTY_DAYS = 30 * 24 * 60 * 60;

describe("how long a sign-in lasts", () => {
  it.each<[Role[], number]>([
    [[], THIRTY_DAYS],
    [["volunteer"], THIRTY_DAYS],
    [["host_member"], THIRTY_DAYS],
    [["volunteer", "host_member"], THIRTY_DAYS],
    [["admin"], TWELVE_HOURS],
    [["host_member", "admin"], TWELVE_HOURS],
  ])("for the roles %j is %i seconds", (roles, seconds) => {
    expect(signInSeconds(roles)).toBe(seconds);
  });
});

// As docs/02, ADR-03 states them.
describe("the limits on signing in", () => {
  it("gives a code 6 digits, 10 minutes and 3 tries", () => {
    expect(SIGN_IN_CODE).toEqual({ digits: 6, validSeconds: 10 * 60, tries: 3 });
  });

  it("gives the second step 5 tries in 10 minutes, and locks it 15 minutes after 10", () => {
    expect(SECOND_STEP).toEqual({
      tries: 5,
      validSeconds: 10 * 60,
      wrongBeforeLock: 10,
      lockSeconds: 15 * 60,
    });
  });
});
