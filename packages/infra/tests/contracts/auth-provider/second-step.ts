// Setting up the second step.
import { signInSeconds } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  awaiting,
  begun,
  byAuthenticator,
  HOUR,
  keep,
  lastsFor,
  MINUTE,
  newAccount,
  signedIn,
  withSecondStep,
  wrongCode,
  type AuthSubject,
} from "./subject";

// A code of the right shape, where none could be right.
const ANY_CODE = "000000";

export const SETUP_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "sets up a second step only for someone signed in",
    async run(auth) {
      const { provider } = auth;
      expect(await provider.startSecondStep({})).toBeUndefined();
      expect(await provider.confirmSecondStep({}, ANY_CODE)).toBeUndefined();
      // And there is nothing to confirm until one is started.
      const held = await signedIn(auth, (await newAccount(auth)).email);
      expect(await provider.confirmSecondStep(held, ANY_CODE)).toBeUndefined();
      expect(await provider.session(held)).toMatchObject({ secondStepSetUp: false });
    },
  },
  {
    name: "does not let a sign-in waiting for the second step set it up or confirm it",
    async run(auth) {
      const { email, setupUri } = await withSecondStep(auth);
      const waiting = await awaiting(auth, email);
      expect(await auth.provider.startSecondStep(waiting)).toBeUndefined();
      const code = auth.authenticator(setupUri);
      expect(await auth.provider.confirmSecondStep(waiting, code)).toBeUndefined();
      expect(await auth.provider.session(waiting)).toBeUndefined();
    },
  },
  {
    name: "counts a second step only once a code from the authenticator confirms it",
    async run(auth) {
      const { email, held, setupUri, backupCodes } = await begun(auth);
      expect(setupUri).toMatch(/^otpauth:\/\/totp\//);
      expect(new Set(backupCodes).size).toBeGreaterThan(1);
      // The emailed code is still all that signing in takes.
      await signedIn(auth, email);
      const code = auth.authenticator(setupUri);
      expect(await auth.provider.confirmSecondStep(held, wrongCode(code))).toBeUndefined();
      expect(await auth.provider.session(held)).toMatchObject({ secondStepSetUp: false });
      const cookies = await auth.provider.confirmSecondStep(held, auth.authenticator(setupUri));
      expect(cookies).toBeDefined();
      const session = await auth.provider.session(keep(held, cookies));
      expect(session).toMatchObject({ email, secondStepSetUp: true });
    },
  },
  {
    name: "can start a second step again until it is confirmed",
    async run(auth) {
      const { held } = await begun(auth);
      const again = await auth.provider.startSecondStep(held);
      expect(again).toBeDefined();
      const code = auth.authenticator(again?.setupUri ?? "");
      expect(await auth.provider.confirmSecondStep(held, code)).toBeDefined();
    },
  },
  {
    name: "sets up a second step only once",
    async run(auth) {
      const { email, held, setupUri } = await withSecondStep(auth);
      expect(await auth.provider.startSecondStep(held)).toBeUndefined();
      const code = auth.authenticator(setupUri);
      expect(await auth.provider.confirmSecondStep(held, code)).toBeUndefined();
      const waiting = await awaiting(auth, email);
      const proof = byAuthenticator(auth, setupUri);
      expect(await auth.provider.passSecondStep(waiting, proof)).toBeDefined();
    },
  },
  {
    name: "counts a sign-in's end again, from when it began, as its second step is set up",
    async run(auth) {
      const { email, subject } = await newAccount(auth);
      const held = await signedIn(auth, email);
      // Made an Admin since, whose sign-ins are shorter.
      await auth.grant(subject, "admin");
      await auth.pass(HOUR);
      const setup = await auth.provider.startSecondStep(held);
      const code = auth.authenticator(setup?.setupUri ?? "");
      const after = keep(held, await auth.provider.confirmSecondStep(held, code));
      const session = await auth.provider.session(after);
      expect(session).toMatchObject({ secondStepSetUp: true });
      // Someone signing in now shows the time by the provider's own clock, from
      // which this sign-in began an hour before.
      const other = await signedIn(auth, (await newAccount(auth)).email);
      const latest = await auth.provider.session(other);
      const since = Number(latest?.signedInAt) - Number(session?.signedInAt);
      expect(Math.abs(since / 1000 - HOUR)).toBeLessThan(MINUTE);
      // So an hour of it has passed.
      await lastsFor(auth, after, signInSeconds(["admin"]) - HOUR);
    },
  },
  {
    name: "ends the account's other sign-ins when its second step is set up",
    async run(auth) {
      const { email, held, setupUri } = await begun(auth);
      // Signed in by an emailed code alone, as anyone reading the mail could be.
      const other = await signedIn(auth, email);
      const stranger = await signedIn(auth, (await newAccount(auth)).email);
      const code = auth.authenticator(setupUri);
      const after = keep(held, await auth.provider.confirmSecondStep(held, code));
      expect(await auth.provider.session(other)).toBeUndefined();
      expect(await auth.provider.session(after)).toBeDefined();
      expect(await auth.provider.session(stranger)).toBeDefined();
    },
  },
];
