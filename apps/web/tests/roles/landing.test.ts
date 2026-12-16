// Where someone just signed in goes. What they asked for is only ever followed
// to a page of this app, in an area they hold.
import { ROLES, type Role } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { AREAS } from "@/features/roles/areas";
import { landingPath, returnPath, sentTo } from "@/features/roles/landing";

const HOST: Role[] = ["host_member"];

describe("the page asked for", () => {
  it.each(ROLES)("is followed into the area of a role held: %s", (role) => {
    const { home } = AREAS[role];
    for (const asked of [home, `${home}/saved`, `${home}?tab=1`, `${home}/a/b?c=%2F`]) {
      expect(returnPath(asked, [role])).toBe(asked);
    }
  });

  it.each([
    undefined,
    "",
    "host",
    "/",
    "/sign-in",
    "/hosting",
    "/volunteer",
    "/host/../admin",
    "/host/%2e%2e/admin",
    "//elsewhere.example/host",
    "/\\elsewhere.example/host",
    "https://elsewhere.example/host",
    "javascript:alert(1)",
    "//[",
  ])("is not followed to %j", (asked) => {
    expect(returnPath(asked, HOST)).toBeUndefined();
  });

  it("is followed to the account page, whatever the roles", () => {
    expect(returnPath("/account", HOST)).toBe("/account");
    expect(landingPath(["admin"], "/account")).toBe("/account");
    expect(landingPath([], "/account")).toBe("/account");
  });

  it.each(["/accounts", "/account/more", "//elsewhere.example/account"])(
    "is not followed to %j either",
    (asked) => {
      expect(returnPath(asked, HOST)).toBeUndefined();
    },
  );

  it("is followed to a published placement, whatever the roles, and no other public page", () => {
    expect(returnPath("/placements/records-7", [])).toBe("/placements/records-7");
    expect(landingPath(["volunteer"], "/placements/records-7")).toBe("/placements/records-7");
    for (const asked of ["/placements", "/placements/../admin", "//elsewhere/placements/a"]) {
      expect(returnPath(asked, HOST)).toBeUndefined();
    }
  });

  it("is followed to no area for someone with no role", () => {
    expect(returnPath("/host", [])).toBeUndefined();
  });

  it("is read as a browser reads it", () => {
    expect(returnPath("/host/./saved/../drafts", HOST)).toBe("/host/drafts");
  });
});

describe("where a sign-in leads", () => {
  it.each(ROLES)("is the start of the only area held: %s", (role) => {
    expect(landingPath([role])).toBe(AREAS[role].home);
  });

  it("is the area that answers for most, of several", () => {
    expect(landingPath(["volunteer", "host_member"])).toBe("/host");
    expect(landingPath(["host_member", "admin", "volunteer"])).toBe("/admin");
  });

  it("is the page asked for, whichever area it is in", () => {
    expect(landingPath(["volunteer", "admin"], "/volunteer/saved")).toBe("/volunteer/saved");
  });

  it("is the first area where the page asked for isn't theirs", () => {
    expect(landingPath(["volunteer"], "/admin")).toBe("/volunteer");
  });

  it("is the sign-in page for someone with no role", () => {
    expect(landingPath([], "/host")).toBe("/sign-in");
  });

  it("names the page to come back to", () => {
    expect(sentTo("sign-in", "/host?a=1&b=2")).toBe("/sign-in?next=%2Fhost%3Fa%3D1%26b%3D2");
    expect(sentTo("second-step", "/admin")).toBe("/second-step");
  });
});
