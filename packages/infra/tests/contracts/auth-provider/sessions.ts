// Who is signed in, for how long, and signing out.
import { LONGEST_SIGN_IN_SECONDS, signInSeconds } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  byAuthenticator,
  codeFor,
  cookiesOf,
  keep,
  lastsFor,
  newAccount,
  signedIn,
  type AuthSubject,
} from "./subject";

// The clocks of the test and the provider need not agree to the second.
const NEAR_MS = 60_000;

// The cookies of each answer that sets or drops one: a sign-in, setting up a
// second step, a sign-in that waits for it, passing it, and signing out.
async function everyCookie(auth: AuthSubject) {
  const { provider, authenticator } = auth;
  const { email } = await newAccount(auth);
  const signIn = async () => provider.signIn(email, await codeFor(auth, email));
  const first = cookiesOf(await signIn());
  const held = keep({}, first);
  const setupUri = (await provider.startSecondStep(held))?.setupUri ?? "";
  const confirmed = await provider.confirmSecondStep(held, authenticator(setupUri));
  const second = cookiesOf(await signIn());
  const waiting = keep({}, second);
  const passed = await provider.passSecondStep(waiting, byAuthenticator(auth, setupUri));
  const left = await provider.signOut(keep(waiting, passed));
  // Each of these must set or drop a cookie. Setting up may keep the one held.
  for (const cookies of [first, second, passed ?? [], left]) {
    expect(cookies.length).toBeGreaterThan(0);
  }
  expect(confirmed).toBeDefined();
  return [first, confirmed ?? [], second, passed ?? [], left].flat();
}

export const SESSION_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "signs in with the code, and the session says who",
    async run(auth) {
      const { email, subject } = await newAccount(auth);
      const code = await codeFor(auth, email);
      const attempt = await auth.provider.signIn(email.toUpperCase(), code);
      expect(attempt.outcome).toBe("signed-in");
      const session = await auth.provider.session(keep({}, cookiesOf(attempt)));
      expect(session).toEqual({
        subject,
        email,
        signedInAt: expect.any(Date),
        secondStepSetUp: false,
      });
      expect(Math.abs(Date.now() - Number(session?.signedInAt))).toBeLessThan(NEAR_MS);
    },
  },
  {
    name: "has no session for a browser that has not signed in",
    async run(auth) {
      const { email } = await newAccount(auth);
      const held = await signedIn(auth, email);
      const madeUp = Object.fromEntries(Object.keys(held).map((name) => [name, "made-up"]));
      expect(await auth.provider.session({})).toBeUndefined();
      expect(await auth.provider.session(madeUp)).toBeUndefined();
    },
  },
  {
    name: "ends a sign-in after the longest it may last, used or not",
    async run(auth) {
      const held = await signedIn(auth, (await newAccount(auth)).email);
      await lastsFor(auth, held, LONGEST_SIGN_IN_SECONDS);
    },
  },
  {
    name: "ends an Admin's sign-in sooner",
    async run(auth) {
      const { email, subject } = await newAccount(auth);
      await auth.grant(subject, "admin");
      const held = await signedIn(auth, email);
      await lastsFor(auth, held, signInSeconds(["admin"]));
    },
  },
  {
    name: "signs out the browser's own sign-in, for good",
    async run(auth) {
      const { email } = await newAccount(auth);
      const here = await signedIn(auth, email);
      const there = await signedIn(auth, email);
      const cookies = await auth.provider.signOut(here);
      expect(keep(here, cookies)).toEqual({});
      // Also when the old cookie is sent again.
      expect(await auth.provider.session(here)).toBeUndefined();
      expect(await auth.provider.session(there)).toBeDefined();
    },
  },
  {
    name: "ends nobody's sign-in for a browser that has none",
    async run(auth) {
      const held = await signedIn(auth, (await newAccount(auth)).email);
      await auth.provider.signOut({});
      expect(await auth.provider.session(held)).toBeDefined();
    },
  },
  {
    name: "keeps its cookies from scripts, other sites and plain connections",
    async run(auth) {
      for (const cookie of await everyCookie(auth)) {
        expect(cookie).toMatchObject({ httpOnly: true, secure: true, path: "/" });
        expect(cookie.sameSite).not.toBe("none");
      }
    },
  },
];
