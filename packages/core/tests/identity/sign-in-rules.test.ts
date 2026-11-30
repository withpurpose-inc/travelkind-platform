import { describe, expect, it } from "vitest";
import { signInSeconds, type Role } from "../../src";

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
