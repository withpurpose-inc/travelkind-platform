// @vitest-environment happy-dom
// What the public pages' header says of the visitor, once the browser has asked.
import type { Role } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PublicLayout from "@/app/(public)/layout";
import { GET } from "@/app/api/session/route";
import { AccountLinks, SignedInLine, WhoIsLooking } from "@/features/roles/public-account";
import { SESSION_ROUTE, whoIs, type Who } from "@/features/roles/who";
import { siteCopy } from "@/features/site/copy";
import { publicLinks, routes } from "@/features/site/routes";
import { SiteFrame } from "@/features/site/site-frame";
import { hrefs, render, renderAgain, texts } from "./render";

const visitor = vi.hoisted(() => vi.fn());
vi.mock("@/server/visitor", () => ({ currentVisitor: visitor }));
vi.mock("@/features/account/actions", () => ({ leave: vi.fn() }));

const EMAIL = "person@example.test";
const answer = (who: Who, ok = true) =>
  vi.fn().mockResolvedValue({ ok, json: () => Promise.resolve(who) });
const signedIn = (...roles: Role[]): Who => ({
  status: "signed-in",
  email: EMAIL,
  name: "Pat",
  roles,
});

const header = (fetched: ReturnType<typeof answer> | (() => Promise<never>)) => {
  vi.stubGlobal("fetch", fetched);
  return render(
    <WhoIsLooking>
      <AccountLinks />
      <SignedInLine />
    </WhoIsLooking>,
  );
};
const settled = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("the header of the public pages", () => {
  it("offers signing in, and asks who is looking without keeping an answer", async () => {
    const fetched = answer({ status: "signed-out" });
    const page = await header(fetched);
    await settled();
    expect(fetched).toHaveBeenCalledWith(SESSION_ROUTE, { cache: "no-store" });
    expect(hrefs(page, "a")).toEqual([routes.signIn]);
    expect(texts(page, "a")).toEqual([`${siteCopy.links.signIn}↗`]);
    expect(page.querySelector("form")).toBeNull();
  });

  it("offers someone signed in their areas, as the roles are listed, and the way out, and says who they are", async () => {
    const page = await header(answer(signedIn("admin", "volunteer")));
    await vi.waitFor(() => expect(page.querySelector("form button")).not.toBeNull());
    expect(hrefs(page, "a")).toEqual(["/volunteer", "/admin", routes.account]);
    expect(texts(page, "a").slice(0, 2)).toEqual(["Volunteer", "Admin"]);
    expect(page.querySelector("form button")?.textContent).toBe("Sign out");
    expect(page.textContent).toContain(EMAIL);
    expect(page.textContent).toContain("Pat");
    expect(page.textContent).not.toContain(siteCopy.links.signIn);
  });

  it("offers someone with no role only the way out", async () => {
    const page = await header(answer(signedIn()));
    await vi.waitFor(() => expect(page.querySelector("form button")).not.toBeNull());
    expect(hrefs(page, "a")).toEqual([routes.account]);
  });

  it("offers someone setting up their second step the way out, and no area or name", async () => {
    const page = await header(answer({ status: "setting-up" }));
    await vi.waitFor(() => expect(page.querySelector("form button")).not.toBeNull());
    expect(page.querySelectorAll("a")).toHaveLength(0);
    expect(page.textContent).not.toContain("Signed in as");
  });

  it("asks again at each page, as someone signs in or out between them", async () => {
    const fetched = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ status: "signed-out" }) })
      .mockResolvedValue({ ok: true, json: () => Promise.resolve(signedIn("volunteer")) });
    vi.stubGlobal("fetch", fetched);
    // A new element each time, as the layout is drawn again for the next page.
    const tree = () => (
      <WhoIsLooking>
        <AccountLinks />
      </WhoIsLooking>
    );
    const { page, redraw } = await renderAgain(tree());
    await settled();
    expect(hrefs(page, "a")).toEqual([routes.signIn]);
    await redraw(tree());
    await vi.waitFor(() => expect(hrefs(page, "a")).toEqual(["/volunteer"]));
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["is refused", () => answer({ status: "signed-out" }, false)],
    ["fails", () => vi.fn().mockRejectedValue(new Error("offline"))],
  ])("keeps offering signing in when asking who %s", async (_, fetched) => {
    const page = await header(fetched());
    await settled();
    expect(hrefs(page, "a")).toEqual([routes.signIn]);
  });
});

describe("the answer about who is looking", () => {
  it.each([
    [{ status: "signed-out", cookies: [] }, { status: "signed-out" }],
    [{ status: "second-step-setup", userId: "u", named: true }, { status: "setting-up" }],
    [
      {
        status: "signed-in",
        email: EMAIL,
        name: "Pat",
        actor: { roles: ["volunteer"], userId: "u" },
      },
      { status: "signed-in", email: EMAIL, name: "Pat", roles: ["volunteer"] },
    ],
  ])("holds what the header needs and nothing more of %j", (session, who) => {
    expect(whoIs(session as never)).toEqual(who);
  });

  it("is sent to the one who asked, and not kept for another", async () => {
    visitor.mockResolvedValue({ status: "signed-out", cookies: [{ name: "x", value: "y" }] });
    const sent = await GET();
    expect(await sent.json()).toEqual({ status: "signed-out" });
    expect(sent.headers.get("Cache-Control")).toBe("private, no-store");
  });
});

describe("the public layout", () => {
  it("has the public links, the same for everyone, and asks the browser who is looking", () => {
    const element = PublicLayout({ children: "page", params: Promise.resolve({}) });
    expect(element.type).toBe(WhoIsLooking);
    const frame = element.props.children;
    expect(frame.type).toBe(SiteFrame);
    expect(frame.props.items).toBe(publicLinks);
    expect(frame.props.items.map((item: { href: string }) => item.href)).not.toContain(
      routes.signIn,
    );
    expect(frame.props.extra.type).toBe(AccountLinks);
    expect(frame.props.note.type).toBe(SignedInLine);
  });
});
