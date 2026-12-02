// Who may invite Admins (docs/04).
import { describe, expect, it } from "vitest";
import { mayInviteAdmins, ROLES, type Actor } from "../../src";

const actor = (roles: Actor["roles"], emailVerified = true): Actor => ({
  userId: "u1",
  roles,
  emailVerified,
});

describe("inviting Admins", () => {
  it("is for a verified Admin", () => {
    expect(mayInviteAdmins(actor(["admin"]), undefined)).toBe(true);
    expect(mayInviteAdmins(actor(["volunteer", "admin"]), undefined)).toBe(true);
  });

  it.each(ROLES.filter((role) => role !== "admin"))("is not for a %s", (role) => {
    expect(mayInviteAdmins(actor([role]), undefined)).toBe(false);
  });

  it.each([
    ["nobody signed in", undefined],
    ["an Admin whose address is not shown to be theirs", actor(["admin"], false)],
    ["someone with no role", actor([])],
  ])("is not for %s", (_, who) => {
    expect(mayInviteAdmins(who, undefined)).toBe(false);
  });
});
