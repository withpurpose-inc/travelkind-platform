// What a user can be, and what they may choose for themselves (docs/04).
import { describe, expect, it } from "vitest";
import { byRank, isRegistrationRole, REGISTRATION_ROLES, ROLES, type Role } from "../../src";

describe("the roles", () => {
  it("let a person register as a Volunteer or a Host member", () => {
    expect(REGISTRATION_ROLES).toEqual(["volunteer", "host_member"]);
    for (const role of REGISTRATION_ROLES) expect(isRegistrationRole(role)).toBe(true);
  });

  it.each(["admin", "", "Volunteer", "volunteer ", "constructor"])(
    "let nobody register as %j",
    (role) => {
      expect(isRegistrationRole(role)).toBe(false);
    },
  );

  it("hold every role that can be chosen", () => {
    expect(ROLES).toEqual(expect.arrayContaining([...REGISTRATION_ROLES]));
  });
});

describe("the roles of someone with several", () => {
  it.each<[Role[], Role[]]>([
    [
      ["volunteer", "host_member"],
      ["host_member", "volunteer"],
    ],
    [
      ["volunteer", "admin", "host_member"],
      ["admin", "host_member", "volunteer"],
    ],
    [
      ["admin", "volunteer"],
      ["admin", "volunteer"],
    ],
    [["volunteer"], ["volunteer"]],
    [[], []],
  ])("put the one that answers for most first: %j", (held, ranked) => {
    const before = [...held];
    expect(byRank(held)).toEqual(ranked);
    // The list given is left as it was.
    expect(held).toEqual(before);
  });

  it("have a place for every role", () => {
    expect(byRank(ROLES)).toHaveLength(ROLES.length);
  });
});
