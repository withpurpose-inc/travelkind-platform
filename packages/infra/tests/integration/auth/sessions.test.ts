// A sign-in (docs/02, ADR-03): a cookie the server sets, lasting 30 days, or 12
// hours for an Admin, however much it is used.
import { describe, expect, it } from "vitest";
import { createBetterAuth } from "../../../src/adapters/auth/better-auth/instance";
import { cookiesAfter, createAuthFixture } from "./fixture";

const fixture = await createAuthFixture();

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

async function signedIn(headers?: Headers) {
  const account = await fixture.register();
  return { ...account, cookies: await fixture.signIn(account.email, headers) };
}

describe("how long a sign-in lasts", () => {
  it.each([
    ["someone with no role yet", [], 30 * DAY],
    ["a Volunteer", ["volunteer"], 30 * DAY],
    ["an Admin", ["admin"], 12 * HOUR],
    ["an Admin who also volunteers", ["volunteer", "admin"], 12 * HOUR],
  ] as const)("for %s", async (_who, roles, seconds) => {
    const { email, subject } = await fixture.register();
    fixture.roles.set(subject, roles);
    await fixture.signIn(email);
    expect(await fixture.sessions(subject)).toEqual([expect.objectContaining({ seconds })]);
  });

  it("is not made longer by using it", async () => {
    const { subject, cookies } = await signedIn();
    await fixture.age(subject, "20 days");
    const [before] = await fixture.sessions(subject);
    await expect(fixture.sessionOf(cookies)).resolves.toMatchObject({ user: { id: subject } });
    const [after] = await fixture.sessions(subject);
    expect(after.expires_at).toEqual(before.expires_at);
  });

  it("ends when its time has passed", async () => {
    const { subject, cookies } = await signedIn();
    await fixture.age(subject, "31 days");
    await expect(fixture.sessionOf(cookies)).resolves.toBeNull();
  });
});

describe("a sign-in", () => {
  it("is read from the cookie the server set", async () => {
    const { email, subject, cookies } = await signedIn();
    await expect(fixture.sessionOf(cookies)).resolves.toMatchObject({
      user: { id: subject, email },
    });
  });

  // The cookie is the sign-in's token and the server's signature of it.
  it.each([
    [
      "its signature changed",
      (token: string, signature: string) => {
        const other = signature.startsWith("A") ? "B" : "A";
        return `${token}.${other}${signature.slice(1)}`;
      },
    ],
    ["no signature", (token: string) => token],
  ])("is not read from a cookie with %s", async (_what, change) => {
    const { cookies } = await signedIn();
    const [name, value] = (cookies.get("cookie") ?? "").split("=");
    const [token, signature] = value.split(".");
    const changed = new Headers({ cookie: `${name}=${change(token, signature)}` });
    await expect(fixture.sessionOf(changed)).resolves.toBeNull();
  });

  it("is ended by signing out", async () => {
    const { subject, cookies } = await signedIn();
    const answer = await fixture.auth.api.signOut({ headers: cookies, returnHeaders: true });
    expect(cookiesAfter(answer.headers, cookies).get("cookie")).toBeNull();
    // The old cookie, kept by someone, is worth nothing.
    await expect(fixture.sessionOf(cookies)).resolves.toBeNull();
    expect(await fixture.sessions(subject)).toEqual([]);
  });

  it("keeps nothing about the person's address or browser", async () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.9",
      "user-agent": "A browser",
    });
    const { subject } = await signedIn(headers);
    expect(await fixture.sessions(subject)).toEqual([
      expect.objectContaining({ ip_address: null, user_agent: null }),
    ]);
  });
});

describe("the sign-in cookie", () => {
  const cookieOf = async (baseURL: string) => {
    const auth = createBetterAuth({ ...fixture.settings, baseURL });
    const { email } = await fixture.register();
    const code = await fixture.newCode(email);
    const answer = await auth.api.signInEmailOTP({
      body: { email, otp: code },
      returnHeaders: true,
    });
    return answer.headers.getSetCookie();
  };

  it("is kept from scripts and other sites, and sent only when encrypted", async () => {
    const cookies = await cookieOf("https://app.example.test");
    expect(cookies).toHaveLength(1);
    const [pair, ...attributes] = cookies[0].split("; ");
    expect(pair).toMatch(/^__Secure-auth\.session_token=/);
    expect(attributes).toEqual(
      expect.arrayContaining(["HttpOnly", "SameSite=Lax", "Secure", "Path=/"]),
    );
    expect(attributes).toContain(`Max-Age=${30 * DAY}`);
  });

  it("works for an app served without encryption on this machine", async () => {
    const [cookie] = await cookieOf("http://localhost:3000");
    expect(cookie).toMatch(/^auth\.session_token=/);
    expect(cookie).not.toContain("Secure");
  });
});
