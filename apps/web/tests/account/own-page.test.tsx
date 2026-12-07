// @vitest-environment happy-dom
// The page of a signed-in person's own details.
import type { Role } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Account, { metadata } from "@/app/account/page";
import { render, texts } from "../site/render";

const visitor = vi.hoisted(() => vi.fn());
const ownAccount = vi.hoisted(() => vi.fn());
vi.mock("@/app/account/actions", () => ({
  saveOwnName: vi.fn(),
  changeOwnAddress: vi.fn(),
  secureOwnAccount: vi.fn(),
}));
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
    version: 2,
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

  it("offers the name to anyone with a role", async () => {
    signedIn("volunteer");
    const page = await open();
    expect(page.querySelector<HTMLInputElement>('input[name="version"]')?.value).toBe("2");
    const field = page.querySelector<HTMLInputElement>('input[name="name"]')!;
    expect([field.value, field.autocomplete, field.required]).toEqual(["", "name", false]);
    expect(texts(page, "label")).toEqual(["Full name", "New email address"]);
    expect(page.querySelector('[role="alert"], [role="status"]')).toBeNull();
  });

  it("shows the name there is", async () => {
    signedIn("volunteer");
    ownAccount.mockResolvedValue({
      email: "person@example.test",
      name: "Ada Obi",
      joinedAt: new Date(0),
      version: 4,
    });
    const page = await open();
    expect(page.querySelector<HTMLInputElement>('input[name="name"]')?.value).toBe("Ada Obi");
  });

  it("says so where no role is held, and offers no name to change", async () => {
    signedIn();
    const page = await open();
    expect(details(page)).toContain("Roles: None");
    expect(page.querySelector("form")).toBeNull();
  });

  const intents = (page: ParentNode) =>
    [...page.querySelectorAll<HTMLButtonElement>('button[name="intent"]')].map(
      ({ value }) => value,
    );

  it.each([
    ["a Volunteer", "volunteer", ["others"]],
    ["an Admin", "admin", ["others", "backup-codes", "authenticator"]],
  ] as const)("offers %s the security there is to keep", async (_, role, offered) => {
    signedIn(role);
    expect(intents(await open())).toEqual(offered);
  });

  it("asks for a new address before it asks for any code", async () => {
    signedIn("volunteer");
    const page = await open();
    const field = page.querySelector<HTMLInputElement>('input[type="email"]')!;
    expect([field.name, field.required]).toEqual(["email", true]);
    expect(field.closest("form")!.querySelector<HTMLInputElement>('[name="intent"]')?.value).toBe(
      "ask",
    );
    expect(page.querySelector('input[name="code"]')).toBeNull();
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
