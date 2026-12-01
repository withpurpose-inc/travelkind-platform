// Signing in to an account that has a second step.
import {
  SECOND_STEP,
  signInSeconds,
  type SecondStepProof,
  type SentCookies,
} from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  awaiting,
  byAuthenticator,
  codeFor,
  cookiesOf,
  keep,
  lastsFor,
  MINUTE,
  withSecondStep,
  wrongProof,
  type AuthSubject,
} from "./subject";

const { tries, validSeconds, wrongBeforeLock, lockSeconds } = SECOND_STEP;

const pass = ({ provider }: AuthSubject, waiting: SentCookies, proof: SecondStepProof) =>
  provider.passSecondStep(waiting, proof);

// A new sign-in that waits, and the wrong tries made on it.
async function guess(auth: AuthSubject, email: string, setupUri: string, times: number) {
  const waiting = await awaiting(auth, email);
  for (let attempt = 0; attempt < times; attempt += 1) {
    expect(await pass(auth, waiting, wrongProof(auth, setupUri))).toBeUndefined();
  }
  return waiting;
}

// That many wrong tries with nothing right between them, over as many sign-ins
// as they need.
async function wrongInARow(auth: AuthSubject, email: string, setupUri: string, times: number) {
  for (let made = 0; made < times; made += tries) {
    await guess(auth, email, setupUri, Math.min(tries, times - made));
  }
}

// What a new sign-in with the right proof comes to.
async function rightly(auth: AuthSubject, email: string, setupUri: string) {
  const waiting = await awaiting(auth, email);
  return pass(auth, waiting, byAuthenticator(auth, setupUri));
}

export const CHALLENGE_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "opens no session by an emailed code alone once the second step is set up",
    async run(auth) {
      const { email } = await withSecondStep(auth);
      const attempt = await auth.provider.signIn(email, await codeFor(auth, email));
      expect(attempt.outcome).toBe("second-step-needed");
      expect(await auth.provider.session(keep({}, cookiesOf(attempt)))).toBeUndefined();
    },
  },
  {
    name: "signs in once when the authenticator's code is right",
    async run(auth) {
      const { email, subject, setupUri } = await withSecondStep(auth);
      const waiting = await awaiting(auth, email);
      // Also when it is sent several times at once.
      const send = () => pass(auth, waiting, byAuthenticator(auth, setupUri));
      const answers = await Promise.all([send(), send(), send()]);
      const passed = answers.filter((cookies) => cookies !== undefined);
      expect(passed).toHaveLength(1);
      const session = await auth.provider.session(keep(waiting, passed[0]));
      expect(session).toMatchObject({ subject, email, secondStepSetUp: true });
      expect(await send()).toBeUndefined();
    },
  },
  {
    name: "passes the second step only for a sign-in that waits for it",
    async run(auth) {
      const { email, held, setupUri } = await withSecondStep(auth);
      const waiting = await awaiting(auth, email);
      const madeUp = Object.fromEntries(Object.keys(waiting).map((name) => [name, "made-up"]));
      const proof = byAuthenticator(auth, setupUri);
      // A sign-in waits, in another browser than each of these.
      for (const browser of [{}, held, madeUp]) {
        expect(await pass(auth, browser, proof)).toBeUndefined();
      }
      expect(await pass(auth, waiting, proof)).toBeDefined();
    },
  },
  {
    name: "takes each backup code once",
    async run(auth) {
      const { email, backupCodes } = await withSecondStep(auth);
      const [first, second] = backupCodes.map((code) => ({ kind: "backup" as const, code }));
      // Two sign-ins try the one code at once.
      const both = [await awaiting(auth, email)];
      both.push(await awaiting(auth, email));
      const answers = await Promise.all(both.map((waiting) => pass(auth, waiting, first)));
      expect(answers.filter((cookies) => cookies !== undefined)).toHaveLength(1);
      const waiting = await awaiting(auth, email);
      expect(await pass(auth, waiting, first)).toBeUndefined();
      expect(await pass(auth, waiting, second)).toBeDefined();
    },
  },
  {
    name: `gives one sign-in ${tries} wrong tries at the second step`,
    async run(auth) {
      const { email, setupUri } = await withSecondStep(auth);
      const right = () => byAuthenticator(auth, setupUri);
      const almost = await guess(auth, email, setupUri, tries - 1);
      expect(await pass(auth, almost, right())).toBeDefined();
      const spent = await guess(auth, email, setupUri, tries);
      expect(await pass(auth, spent, right())).toBeUndefined();
    },
  },
  {
    name: "waits for the second step only so long",
    async run(auth) {
      const { email, setupUri } = await withSecondStep(auth);
      const first = await awaiting(auth, email);
      await auth.pass(validSeconds - MINUTE);
      expect(await pass(auth, first, byAuthenticator(auth, setupUri))).toBeDefined();
      const second = await awaiting(auth, email);
      await auth.pass(validSeconds + 1);
      expect(await pass(auth, second, byAuthenticator(auth, setupUri))).toBeUndefined();
    },
  },
  {
    name: "locks an account's second step for a while after too many wrong tries in a row",
    async run(auth) {
      const { email, setupUri } = await withSecondStep(auth);
      // One try short of the lock, the right code still passes.
      await wrongInARow(auth, email, setupUri, wrongBeforeLock - 1);
      expect(await rightly(auth, email, setupUri)).toBeDefined();
      await wrongInARow(auth, email, setupUri, wrongBeforeLock);
      expect(await rightly(auth, email, setupUri)).toBeUndefined();
      await auth.pass(lockSeconds - MINUTE);
      expect(await rightly(auth, email, setupUri)).toBeUndefined();
      await auth.pass(MINUTE + 1);
      // The count starts again: one more wrong try does not lock it.
      await guess(auth, email, setupUri, 1);
      expect(await rightly(auth, email, setupUri)).toBeDefined();
    },
  },
  {
    name: "counts towards the lock only wrong tries in a row",
    async run(auth) {
      const { email, setupUri } = await withSecondStep(auth);
      for (let round = 0; round * (tries - 1) <= wrongBeforeLock; round += 1) {
        const waiting = await guess(auth, email, setupUri, tries - 1);
        expect(await pass(auth, waiting, byAuthenticator(auth, setupUri))).toBeDefined();
      }
    },
  },
  {
    name: "gives a sign-in that passed the second step the same length",
    async run(auth) {
      const { email, subject, setupUri } = await withSecondStep(auth);
      await auth.grant(subject, "admin");
      const waiting = await awaiting(auth, email);
      const cookies = await pass(auth, waiting, byAuthenticator(auth, setupUri));
      const held = keep(waiting, cookies);
      await lastsFor(auth, held, signInSeconds(["admin"]));
    },
  },
];
