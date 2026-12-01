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

const open = async () => render(await AreaFrame({ children: <p id="held">held</p> }));

const signedIn = (...roles: Role[]) =>
  visitor.mockResolvedValue({ status: "signed-in", actor: { roles } });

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
