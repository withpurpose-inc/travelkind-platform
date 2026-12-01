// What a user can be, and what they may choose for themselves (docs/04).
import { describe, expect, it } from "vitest";
import { isRegistrationRole, REGISTRATION_ROLES, ROLES } from "../../src";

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
