// How the adapter sets the library up: its cookies, its log, and how a failure
// is told apart from a refusal.
import { LONGEST_SIGN_IN_SECONDS, SECOND_STEP, type Cookie } from "@travelkind/core";
import { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createBetterAuth } from "../../../src/adapters/auth/better-auth/instance";
import { createBetterAuthProvider } from "../../../src/adapters/auth/better-auth/provider";
import {
  codeFor,
  cookiesOf,
  keep,
  newAccount,
  signedIn,
  withSecondStep,
} from "../../contracts/auth-provider/subject";
import { createAuthFixture } from "./fixture";

const { subject: auth, settings, url, reported } = await createAuthFixture();

const named = (cookies: ReadonlyArray<Cookie>) =>
  cookies
    .filter(({ maxAgeSeconds }) => maxAgeSeconds !== 0)
    .map(({ name, maxAgeSeconds, secure }) => ({ name, maxAgeSeconds, secure }));

describe("the adapter's cookies", () => {
  it("are named without naming the library, and kept as long as what they stand for", async () => {
    const { email } = await newAccount(auth);
    const attempt = await auth.provider.signIn(email, await codeFor(auth, email));
    expect(named(cookiesOf(attempt))).toEqual([
      {
        name: "__Secure-auth.session_token",
        maxAgeSeconds: LONGEST_SIGN_IN_SECONDS,
        secure: true,
      },
    ]);
    const account = await withSecondStep(auth);
    const code = await codeFor(auth, account.email);
    expect(named(cookiesOf(await auth.provider.signIn(account.email, code)))).toEqual([
      { name: "__Secure-auth.two_factor", maxAgeSeconds: SECOND_STEP.validSeconds, secure: true },
    ]);
  });

  it("work for an app served without encryption on this machine", async () => {
    const provider = createBetterAuthProvider({ ...settings, baseURL: "http://localhost:3000" });
    const { email } = await newAccount(auth);
    const attempt = await provider.signIn(email, await codeFor(auth, email));
    const [cookie] = cookiesOf(attempt);
    expect(cookie).toMatchObject({ name: "auth.session_token", secure: false, httpOnly: true });
    expect(await provider.session({ [cookie.name]: cookie.value })).toMatchObject({ email });
  });
});

describe("setting up an authenticator", () => {
  it("names the app and the account", async () => {
    const { email, setupUri } = await withSecondStep(auth);
    const address = new URL(setupUri);
    expect(address.searchParams.get("issuer")).toBe(settings.appName);
    expect(decodeURIComponent(address.pathname)).toBe(`/${settings.appName}:${email}`);
  });
});

describe("what the library says", () => {
  it("goes to the app's log, not to the console", async () => {
    const written = [
      vi.spyOn(console, "error"),
      vi.spyOn(console, "warn"),
      vi.spyOn(console, "log"),
    ];
    const { email } = await newAccount(auth);
    reported.length = 0;
    // The app sends no code through the library, which logs the refusal.
    const library = createBetterAuth(settings);
    await library.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
    await vi.waitFor(() => expect(reported).not.toHaveLength(0));
    expect(reported[0].message).toMatch(/^Sign-in library error: /);
    expect(reported[0].cause).toMatchObject({ message: "The app sends sign-in codes itself" });
    for (const stream of written) expect(stream).not.toHaveBeenCalled();
  });
});

describe("a sign-in whose roles can't be read", () => {
  // How long it may last depends on them.
  it("is a failure, and none is opened", async () => {
    const provider = createBetterAuthProvider({
      ...settings,
      rolesOf: async () => {
        throw new Error("The roles can't be read.");
      },
    });
    const { email, subject } = await newAccount(auth);
    const code = await codeFor(auth, email);
    await expect(provider.signIn(email, code)).rejects.toThrow();
    const rows = await query(url, `SELECT 1 FROM auth_session WHERE user_id = '${subject}'`);
    expect(rows).toEqual([]);
  });
});

describe("a database that can't be reached", () => {
  // Signed in, and with a sign-in waiting, while the database still answered.
  async function broken() {
    const pool = new Pool({ connectionString: url });
    const provider = createBetterAuthProvider({ ...settings, pool });
    const { email } = await newAccount(auth);
    const held = await signedIn(auth, email);
    const account = await withSecondStep(auth);
    const code = await codeFor(auth, account.email);
    const waiting = keep({}, cookiesOf(await auth.provider.signIn(account.email, code)));
    await pool.end();
    return { provider, email, held, waiting };
  }

  it("is a failure, never taken for a refusal or a signed-out browser", async () => {
    const { provider, email, held, waiting } = await broken();
    const calls = {
      addAccount: provider.addAccount(email),
      newCode: provider.newCode(email),
      signIn: provider.signIn(email, "000000"),
      session: provider.session(held),
      signOut: provider.signOut(held),
      startSecondStep: provider.startSecondStep(held),
      confirmSecondStep: provider.confirmSecondStep(held, "000000"),
      passSecondStep: provider.passSecondStep(waiting, { kind: "authenticator", code: "000000" }),
    };
    const outcomes = await Promise.all(
      Object.entries(calls).map(async ([name, call]) => {
        const answered = await call.then(
          () => true,
          () => false,
        );
        return answered ? name : undefined;
      }),
    );
    expect(outcomes.filter(Boolean)).toEqual([]);
  });
});
