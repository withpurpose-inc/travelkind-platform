// Who may enter a role's area, and what is answered to the rest (docs/04).
import { describe, expect, it } from "vitest";
import { entryTo, ROLES, type CurrentSession, type Role } from "../../src";

const signedIn = (roles: Role[], emailVerified = true): CurrentSession => ({
  status: "signed-in",
  actor: { userId: "one", roles, emailVerified },
  email: "person@example.test",
});

describe.each(ROLES)("the %s area", (role) => {
  const others = ROLES.filter((one) => one !== role);

  it("is open to someone with the role, alone or among others", () => {
    for (const roles of [[role], [...ROLES]]) {
      expect(entryTo(role, signedIn(roles))).toEqual({
        to: "open",
        actor: { userId: "one", roles, emailVerified: true },
      });
    }
  });

  it.each([[[]], [others], ...others.map((one) => [[one]])] as Role[][][])(
    "is no page to someone holding %j",
    (roles) => {
      expect(entryTo(role, signedIn(roles))).toEqual({ to: "no-page" });
    },
  );

  it("is no page to someone whose address is not verified", () => {
    expect(entryTo(role, signedIn([role], false))).toEqual({ to: "no-page" });
  });

  it("asks someone not signed in to sign in", () => {
    expect(entryTo(role, { status: "signed-out", cookies: [] })).toEqual({ to: "sign-in" });
  });

  it("asks an Admin who owes a second step to set it up", () => {
    const owing = { status: "second-step-setup", userId: "one", named: false } as const;
    expect(entryTo(role, owing)).toEqual({ to: "second-step" });
  });
});
