import { describe, expect, it } from "vitest";
import { holdsRole, ROLES, type Actor } from "../../src";

const actor = (changes: Partial<Actor> = {}): Actor => ({
  userId: "one",
  roles: ["volunteer"],
  emailVerified: true,
  ...changes,
});

describe("acting in a role", () => {
  it.each(ROLES)("is open to a verified person who holds it: %s", (role) => {
    expect(holdsRole(actor({ roles: [role] }), role)).toBe(true);
  });

  it("is open for each of the roles a person holds", () => {
    const both = actor({ roles: ["volunteer", "host_member"] });
    expect(holdsRole(both, "volunteer")).toBe(true);
    expect(holdsRole(both, "host_member")).toBe(true);
    expect(holdsRole(both, "admin")).toBe(false);
  });

  it.each(ROLES)("is closed to someone who holds no role: %s", (role) => {
    expect(holdsRole(actor({ roles: [] }), role)).toBe(false);
  });

  it.each(ROLES)("is closed to someone whose address is not verified: %s", (role) => {
    expect(holdsRole(actor({ roles: [role], emailVerified: false }), role)).toBe(false);
  });

  it.each(ROLES)("is closed to someone not signed in: %s", (role) => {
    expect(holdsRole(undefined, role)).toBe(false);
  });
});
