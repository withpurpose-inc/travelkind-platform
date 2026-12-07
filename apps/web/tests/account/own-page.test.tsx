// @vitest-environment happy-dom
// The page of a signed-in person's own details.
import type { Role } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Account, { metadata } from "@/app/account/page";
import { render, texts } from "../site/render";

const visitor = vi.hoisted(() => vi.fn());
const ownAccount = vi.hoisted(() => vi.fn());
vi.mock("@/server/visitor", () => ({ currentVisitor: visitor }));
vi.mock("@/server/services", () => ({ getServices: () => ({ account: { ownAccount } }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
  notFound: () => {
    throw new Error("no such page");
  },
}));

const signedIn = (...roles: Role[]) => {
  const actor = { userId: "one", roles, emailVerified: true };
  visitor.mockResolvedValue({ status: "signed-in", actor });
  return actor;
};
const open = async () => render(await Account());
const details = (page: ParentNode) =>
  texts(page, "dt").map((term, at) => `${term}: ${texts(page, "dd")[at]}`);

beforeEach(() => {
  vi.resetAllMocks();
  ownAccount.mockResolvedValue({
    email: "person@example.test",
    joinedAt: new Date("2026-12-01T23:30:00Z"),
  });
});

describe("a person's account page", () => {
  it("tells them their address, roles and the day they joined", async () => {
    const actor = signedIn("host_member", "volunteer");
    const page = await open();
    expect(ownAccount).toHaveBeenCalledExactlyOnceWith(actor);
    expect(texts(page, "h1")).toEqual(["Your account"]);
    expect(details(page)).toEqual([
      "Email: person@example.test",
      "Roles: Volunteer, Host",
      "Joined: 1 Dec 2026",
    ]);
  });

  it("tells an Admin that their second step is set up", async () => {
    signedIn("admin");
    expect(details(await open())).toContain("Second step: Set up");
  });

  it("says so where no role is held", async () => {
    signedIn();
    expect(details(await open())).toContain("Roles: None");
  });

  it.each([
    [{ status: "signed-out", cookies: [] }, "redirected to /sign-in?next=%2Faccount"],
    [{ status: "second-step-setup", userId: "one" }, "redirected to /second-step"],
  ])("shows nothing to %j", async (session, answer) => {
    visitor.mockResolvedValue(session);
    await expect(Account()).rejects.toThrow(answer);
    expect(ownAccount).not.toHaveBeenCalled();
  });

  it("is titled", () => {
    expect(metadata.title).toBe("Your account");
  });
});
