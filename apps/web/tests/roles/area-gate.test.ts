// What is answered for a role's area, or a page that signs in, before any of it
// is made.
import { ROLES, type Role } from "@travelkind/core";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AREAS } from "@/features/roles/areas";
import { turnAway } from "@/server/area-gate";

const session = vi.hoisted(() => vi.fn());
const report = vi.hoisted(() => vi.fn());
vi.mock("@/server/services", () => ({
  getServices: () => ({ account: { currentSession: session } }),
}));
vi.mock("@/server/error-reporting", () => ({ report }));

const APP = "https://app.example.test";
const ask = (path: string, method = "GET") =>
  turnAway(new NextRequest(`${APP}${path}`, { method, headers: { cookie: "session=held" } }));

const signedIn = (...roles: Role[]) =>
  session.mockResolvedValue({
    status: "signed-in",
    actor: { userId: "one", roles, emailVerified: true },
  });
const signedOut = (cookies: object[] = []) =>
  session.mockResolvedValue({ status: "signed-out", cookies });

beforeEach(() => vi.resetAllMocks());

describe("a request outside the role areas", () => {
  it.each([
    "/",
    "/enter-code",
    "/second-step",
    "/accept-invite",
    "/sign-in/more",
    "/hosting",
    "/volunteers",
    "/administrator",
    "/accounts",
    "/account/more",
    "/api/health",
  ])("is let be, without asking who sent it: %s", async (path) => {
    await expect(ask(path)).resolves.toBeUndefined();
    expect(session).not.toHaveBeenCalled();
  });
});

describe.each(ROLES)("a request for the %s area", (role) => {
  const { home } = AREAS[role];

  it("is let through for someone with the role", async () => {
    signedIn(role);
    await expect(ask(`${home}/deeper`)).resolves.toBeUndefined();
    expect(session).toHaveBeenCalledWith({ session: "held" });
  });

  it("is answered as no page at all for someone without it", async () => {
    signedIn(...ROLES.filter((one) => one !== role));
    const answer = await ask(home);
    // That page answers 404 itself, which the browser tests see.
    expect(answer?.headers.get("x-middleware-rewrite")).toBe(`${APP}/_not-found`);
  });

  it("is sent to sign in, to come back to the same address", async () => {
    signedOut();
    const answer = await ask(`${home}/a?tab=1`, "HEAD");
    expect(answer?.status).toBe(307);
    const back = new URLSearchParams({ next: `${home}/a?tab=1` }).toString();
    expect(answer?.headers.get("location")).toBe(`${APP}/sign-in?${back}`);
  });

  it("is sent to set up the second step where that is owed", async () => {
    session.mockResolvedValue({ status: "second-step-setup", userId: "one" });
    const answer = await ask(home);
    expect(answer?.headers.get("location")).toBe(`${APP}/second-step`);
  });
});

describe.each(["/sign-in", "/sign-up"])("a request for %s", (page) => {
  const sentFrom = async (path: string) => {
    const answer = await ask(path);
    expect(answer?.status).toBe(307);
    return answer?.headers.get("location");
  };

  it("sends someone signed in to the area that answers for most", async () => {
    signedIn("volunteer", "admin");
    await expect(sentFrom(page)).resolves.toBe(`${APP}/admin`);
    expect(session).toHaveBeenCalledWith({ session: "held" });
  });

  it("sends them on to the page asked for, in an area of theirs", async () => {
    signedIn("volunteer", "admin");
    const next = new URLSearchParams({ next: "/volunteer?from=mail" });
    await expect(sentFrom(`${page}?${next}`)).resolves.toBe(`${APP}/volunteer?from=mail`);
  });

  it.each(["/admin", "https://elsewhere.example.test/volunteer", "//elsewhere.example.test"])(
    "sends them to their own area when asked for another place: %s",
    async (asked) => {
      signedIn("volunteer");
      const next = new URLSearchParams({ next: asked });
      await expect(sentFrom(`${page}?${next}`)).resolves.toBe(`${APP}/volunteer`);
    },
  );

  it("keeps that answer for nobody", async () => {
    signedIn("volunteer");
    expect((await ask(page))?.headers.get("cache-control")).toBe("private, no-store");
  });

  it.each([
    ["someone signed out", () => signedOut()],
    ["someone with no role", () => signedIn()],
    [
      "an Admin who owes a second step",
      () => session.mockResolvedValue({ status: "second-step-setup" }),
    ],
  ])("lets the page answer %s", async (_, arrive) => {
    arrive();
    await expect(ask(page)).resolves.toBeUndefined();
    expect(session).toHaveBeenCalledOnce();
  });

  it("leaves its form's action to answer for itself", async () => {
    signedIn("volunteer");
    await expect(ask(page, "POST")).resolves.toBeUndefined();
    expect(session).not.toHaveBeenCalled();
  });
});

describe("a request for the account page", () => {
  it.each([[[]], [["volunteer"]], [["admin"]]] as Role[][][])(
    "is let through for anyone signed in, with the roles %j",
    async (roles) => {
      signedIn(...roles);
      await expect(ask("/account")).resolves.toBeUndefined();
      expect(session).toHaveBeenCalledWith({ session: "held" });
    },
  );

  it("is sent to sign in, to come back to it, and kept by nobody", async () => {
    signedOut();
    const answer = await ask("/account");
    expect(answer?.headers.get("location")).toBe(`${APP}/sign-in?next=%2Faccount`);
    expect(answer?.headers.get("cache-control")).toBe("private, no-store");
  });

  it("is sent to set up the second step where that is owed", async () => {
    session.mockResolvedValue({ status: "second-step-setup", userId: "one" });
    expect((await ask("/account"))?.headers.get("location")).toBe(`${APP}/second-step`);
  });
});

describe("an answer given in place of a page", () => {
  // It is for this visitor alone. The page for no page says it may be kept for a
  // year, which would turn others away from the area.
  it.each([
    ["someone without the role", () => signedIn("volunteer")],
    ["someone not signed in", () => signedOut()],
    [
      "an Admin who owes a second step",
      () => session.mockResolvedValue({ status: "second-step-setup" }),
    ],
  ])("is kept by nobody: %s", async (_, arrive) => {
    arrive();
    const answer = await ask("/host");
    expect(answer?.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("what else is done on the way", () => {
  it("drops the cookies of a session just ended", async () => {
    const ended = { name: "session", value: "", path: "/", httpOnly: true, secure: true };
    signedOut([{ ...ended, sameSite: "lax", maxAgeSeconds: 0 }]);
    const set = (await ask("/host"))?.headers.get("set-cookie");
    expect(set).toContain("session=;");
    expect(set).toContain("Max-Age=0");
  });

  it("leaves an action to answer for itself", async () => {
    signedOut();
    await expect(ask("/host", "POST")).resolves.toBeUndefined();
    expect(session).not.toHaveBeenCalled();
  });

  it("lets the page answer, and reports why, when nobody can be asked", async () => {
    const broken = new Error("the database is away");
    session.mockRejectedValue(broken);
    await expect(ask("/host")).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledExactlyOnceWith(broken);
  });
});
