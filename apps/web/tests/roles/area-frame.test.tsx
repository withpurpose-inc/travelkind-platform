// @vitest-environment happy-dom
// The header of a role's area.
import type { Role } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AreaFrame } from "@/features/roles/area-frame";
import { click, hrefs, render, texts } from "../site/render";

const visitor = vi.hoisted(() => vi.fn());
const leave = vi.hoisted(() => vi.fn());
vi.mock("@/server/visitor", () => ({ currentVisitor: visitor }));
vi.mock("@/features/account/actions", () => ({ leave }));
vi.mock("next/navigation", () => ({ usePathname: () => "/host" }));

const open = async (role: Role = "host_member") =>
  render(await AreaFrame({ role, children: <p id="held">held</p> }));

const EMAIL = "person@example.test";
const who = (page: ParentNode) => texts(page, "header > p").join().replace("Your account", "");
const own = (page: ParentNode) => page.querySelector('header > p a[href="/account"]');

const signedIn = (...roles: Role[]) =>
  visitor.mockResolvedValue({ status: "signed-in", actor: { roles }, email: EMAIL });

const signOut = (page: ParentNode) => page.querySelector("header form button");

beforeEach(() => vi.resetAllMocks());

describe("the header of a role's area", () => {
  it("offers someone with one role the public pages and the way out", async () => {
    signedIn("host_member");
    const page = await open();
    expect(hrefs(page, "header nav a")).toEqual(["/"]);
    expect(texts(page, "header nav a")).toEqual(["Public homepage"]);
    expect(page.querySelector("main #held")).not.toBeNull();
    expect(signOut(page)?.textContent).toBe("Sign out");
    await click(signOut(page)!);
    expect(leave).toHaveBeenCalledOnce();
  });

  it("lets someone with several roles move between their areas, marking this one", async () => {
    signedIn("admin", "volunteer", "host_member");
    const page = await open();
    // As the roles are listed, however they were given.
    expect(hrefs(page, "header nav a")).toEqual(["/", "/volunteer", "/host", "/admin"]);
    expect(texts(page, 'header nav a[aria-current="page"]')).toEqual(["Host"]);
  });

  it("shows only the areas held", async () => {
    signedIn("volunteer", "host_member");
    expect(hrefs(await open(), "header nav a")).toEqual(["/", "/volunteer", "/host"]);
  });

  it("offers someone setting up their second step only the way out", async () => {
    visitor.mockResolvedValue({ status: "second-step-setup" });
    const page = await open();
    expect(hrefs(page, "header nav a")).toEqual(["/"]);
    expect(signOut(page)).not.toBeNull();
  });

  it("offers someone not signed in neither", async () => {
    visitor.mockResolvedValue({ status: "signed-out" });
    const page = await open();
    expect(hrefs(page, "header nav a")).toEqual(["/"]);
    expect(signOut(page)).toBeNull();
    expect(page.querySelectorAll("header, footer")).toHaveLength(2);
  });
});

describe("who is signed in", () => {
  it.each([
    ["volunteer", "Volunteer"],
    ["host_member", "Host"],
    ["admin", "Admin"],
  ] as const)("is told by address, in the %s area, by its role", async (role, name) => {
    signedIn("volunteer", "host_member", "admin");
    expect(who(await open(role))).toBe(`Signed in as${EMAIL}· ${name}`);
  });

  it("is told without a role in an area that is not theirs", async () => {
    signedIn("volunteer");
    expect(who(await open("admin"))).toBe(`Signed in as${EMAIL}`);
  });

  it.each(["signed-out", "second-step-setup"])("is not told when %s", async (status) => {
    visitor.mockResolvedValue({ status });
    const page = await open();
    expect(page.querySelector("header > p")).toBeNull();
    expect(page.textContent).not.toContain("Signed in as");
  });
});

describe("the way to a person's own account", () => {
  it("is offered in an area, as a page they are not on", async () => {
    signedIn("host_member");
    const link = own(await open());
    expect(link?.textContent).toBe("Your account");
    expect(link?.hasAttribute("aria-current")).toBe(false);
  });

  it("is marked on that page, which offers every area held, even one", async () => {
    signedIn("host_member");
    const shown = await render(await AreaFrame({ children: null }));
    expect(own(shown)?.getAttribute("aria-current")).toBe("page");
    expect(hrefs(shown, "header nav a")).toEqual(["/", "/host"]);
    expect(who(shown)).toBe(`Signed in as${EMAIL}`);
  });
});

it("tells a person's name with their address, once they have one", async () => {
  visitor.mockResolvedValue({
    status: "signed-in",
    actor: { roles: ["host_member"] },
    email: EMAIL,
    name: "Ada Obi",
  });
  expect(who(await open())).toBe(`Signed in asAda Obi${EMAIL}· Host`);
});
