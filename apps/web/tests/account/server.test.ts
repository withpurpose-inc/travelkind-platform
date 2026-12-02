// What the server reads from a request, and keeps in its cookies (docs/02,
// ADR-03).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { afterResponse } from "@/server/after-response";
import { clientIn, requestClient, UNKNOWN_CLIENT } from "@/server/client-address";
import {
  forgetPending,
  keepPending,
  pendingAddress,
  PENDING_COOKIE,
  readPending,
} from "@/server/pending-sign-in";
import { keepCookies, sentCookies } from "@/server/session-cookies";
import { newRequest, request } from "./request";

const state = vi.hoisted(() => ({
  app: { url: "https://app.example.test", clientAddressHeader: "x-real-ip" },
}));

vi.mock("next/headers", async () => (await import("./request")).nextHeaders);
// What was left to be done once the response is sent.
const left = vi.hoisted(() => vi.fn<(work: () => Promise<void>) => void>());
const report = vi.hoisted(() => vi.fn());
vi.mock("next/server", () => ({ after: left }));
vi.mock("@/server/error-reporting", () => ({ report }));
vi.mock("@/server/services", () => ({ getServices: () => ({ app: state.app }) }));

beforeEach(() => {
  vi.clearAllMocks();
  newRequest();
  state.app = { url: "https://app.example.test", clientAddressHeader: "x-real-ip" };
});

describe("who a request comes from", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    // What the caller wrote, then what the proxy added.
    ["198.51.100.1, 203.0.113.7", "203.0.113.7"],
    [" 203.0.113.7 ", "203.0.113.7"],
    ["2001:db8::1", "2001:db8::1"],
  ])("is the last address in %j", (value, client) => {
    expect(clientIn(value)).toBe(client);
  });

  it.each([null, "", " ", "198.51.100.1, "])("is unknown for %j", (value) => {
    expect(clientIn(value)).toBe(UNKNOWN_CLIENT);
  });

  it("is read from the header the settings name, and no other", async () => {
    request.headers.set("x-forwarded-for", "198.51.100.1");
    await expect(requestClient()).resolves.toBe(UNKNOWN_CLIENT);
    request.headers.set("x-real-ip", "203.0.113.7");
    await expect(requestClient()).resolves.toBe("203.0.113.7");
  });
});

describe("the session's cookies", () => {
  it("are read by name", async () => {
    request.jar.set("one", "1").set("two", "2");
    await expect(sentCookies()).resolves.toEqual({ one: "1", two: "2" });
  });

  it("are set as given, with their life, and dropped by a life of nothing", async () => {
    request.jar.set("old", "x");
    const kept = {
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    } as const;
    await keepCookies([
      { ...kept, name: "old", value: "", maxAgeSeconds: 0 },
      { ...kept, name: "new", value: "y", maxAgeSeconds: 60 },
      { ...kept, name: "browser", value: "z" },
    ]);
    expect(request.set).toEqual([
      { ...kept, name: "old", value: "", maxAge: 0 },
      { ...kept, name: "new", value: "y", maxAge: 60 },
      { ...kept, name: "browser", value: "z", maxAge: undefined },
    ]);
    await expect(sentCookies()).resolves.toEqual({ new: "y", browser: "z" });
  });
});

describe("whom a code was asked for", () => {
  const ODD = "a+b&role=admin@example.test";

  it.each([
    { email: ODD, role: "host_member", next: undefined },
    { email: "person@example.test", role: undefined, next: "/host?tab=1&x=%2F" },
  ])("is kept and read back: %j", async (pending) => {
    await keepPending(pending);
    await expect(readPending()).resolves.toEqual(pending);
    await expect(pendingAddress()).resolves.toBe(pending.email);
  });

  it("says when the code was entered and the second step is what is left", async () => {
    const waiting = { email: "admin@example.test", next: "/admin", secondStep: true };
    await keepPending(waiting);
    expect(request.set[0].value).toBe("email=admin%40example.test&next=%2Fadmin&secondStep=1");
    await expect(readPending()).resolves.toEqual(waiting);
    // The address is no longer one a code is awaited for.
    await expect(pendingAddress()).resolves.toBeUndefined();
  });

  it("is not waiting for the second step unless it says so", async () => {
    request.jar.set(PENDING_COOKIE, "email=admin%40example.test&secondStep=0");
    await expect(readPending()).resolves.toMatchObject({ secondStep: undefined });
  });

  it("is kept where scripts can't read it, for an hour", async () => {
    await keepPending({ email: ODD });
    expect(request.set).toMatchObject([
      { name: PENDING_COOKIE, httpOnly: true, sameSite: "lax", secure: true, maxAge: 3600 },
    ]);
  });

  it("needs no encryption where the app's own address has none", async () => {
    state.app = { ...state.app, url: "http://localhost:3000" };
    await keepPending({ email: ODD });
    expect(request.set[0].secure).toBe(false);
  });

  it.each([undefined, "", "role=volunteer", "email=", "nonsense"])(
    "is nobody when the cookie holds %j",
    async (value) => {
      if (value !== undefined) request.jar.set(PENDING_COOKIE, value);
      await expect(readPending()).resolves.toBeUndefined();
      await expect(pendingAddress()).resolves.toBeUndefined();
    },
  );

  // A browser drops a cookie of more than 4096 bytes, name and value as sent.
  // Next.js encodes the value once more as it sends it.
  const sentBytes = () => PENDING_COOKIE.length + encodeURIComponent(request.set[0].value).length;
  const person = { email: "person@example.test", role: "volunteer" };

  it("keeps a page to come back to that just fits what a browser holds", async () => {
    await keepPending({ ...person, next: "/host?" });
    const room = 4096 - sentBytes();
    newRequest();
    const next = `/host?${"a".repeat(room)}`;
    await keepPending({ ...person, next });
    expect(sentBytes()).toBe(4096);
    await expect(readPending()).resolves.toEqual({ ...person, next });
  });

  it.each([
    ["one byte more than fits", () => "a"],
    ["a few characters that grow as they are encoded", () => "&".repeat(5)],
  ])("leaves the page out, and keeps the rest, given %s", async (_, more) => {
    await keepPending({ ...person, next: "/host?" });
    const room = 4096 - sentBytes();
    newRequest();
    await keepPending({ ...person, next: `/host?${"a".repeat(room)}${more()}` });
    expect(sentBytes()).toBeLessThanOrEqual(4096);
    await expect(readPending()).resolves.toEqual({ ...person, next: undefined });
  });

  it("is forgotten", async () => {
    await keepPending({ email: ODD });
    await forgetPending();
    expect(request.set.at(-1)).toMatchObject({ name: PENDING_COOKIE, maxAge: 0 });
    await expect(readPending()).resolves.toBeUndefined();
  });
});

describe("work left for after a response", () => {
  it("waits until then", async () => {
    const work = vi.fn(async () => {});
    afterResponse(work);
    expect(work).not.toHaveBeenCalled();
    await left.mock.calls[0][0]();
    expect(work).toHaveBeenCalledOnce();
    expect(report).not.toHaveBeenCalled();
  });

  it("is reported when it fails, and raises nothing", async () => {
    const broken = new Error("the run broke");
    afterResponse(() => Promise.reject(broken));
    await expect(left.mock.calls[0][0]()).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledExactlyOnceWith(broken);
  });
});
