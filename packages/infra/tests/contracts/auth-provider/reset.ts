// Taking a second step away, for an Admin who lost the means to pass it.
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  awaiting,
  byAuthenticator,
  codeFor,
  keep,
  newAccount,
  newAddress,
  settled,
  signedIn,
  withSecondStep,
  type AuthSubject,
} from "./subject";

export const RESET_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "takes a second step away, so that a code alone signs in and a new one is set up",
    async run(auth) {
      const { provider } = auth;
      const { email, setupUri } = await withSecondStep(auth);
      expect(await provider.resetSecondStep(email)).toBe(true);
      const attempt = await provider.signIn(email, await codeFor(auth, email));
      expect(attempt.outcome).toBe("signed-in");
      const held = await signedIn(auth, email);
      expect(await provider.session(held)).toMatchObject({ secondStepSetUp: false });
      const fresh = await provider.startSecondStep(held);
      expect(fresh?.setupUri).not.toBe(setupUri);
      const cookies = await provider.confirmSecondStep(
        held,
        auth.authenticator(fresh?.setupUri ?? ""),
      );
      expect(await provider.session(keep(held, cookies))).toMatchObject({ secondStepSetUp: true });
    },
  },
  {
    name: "ends the account's sign-ins, and refuses what the old second step proves",
    async run(auth) {
      const { provider } = auth;
      const { email, held, setupUri, backupCodes } = await withSecondStep(auth);
      const other = await signedIn(auth, (await newAccount(auth)).email);
      const waiting = await awaiting(auth, email);
      expect(await provider.resetSecondStep(email)).toBe(true);
      expect(await provider.session(held)).toBeUndefined();
      expect(await provider.session(other)).toBeDefined();
      const proofs = [
        byAuthenticator(auth, setupUri),
        { kind: "backup" as const, code: backupCodes[0] },
      ];
      for (const proof of proofs) {
        expect(await provider.passSecondStep(waiting, proof)).toBeUndefined();
      }
    },
  },
  {
    name: "has nothing to reset for an account without a second step or an address without one",
    async run(auth) {
      const { provider } = auth;
      const { email } = await newAccount(auth);
      const held = await signedIn(auth, email);
      expect(await provider.resetSecondStep(email)).toBe(false);
      expect(await provider.resetSecondStep(newAddress())).toBe(false);
      expect(await provider.session(held)).toBeDefined();
    },
  },
  {
    name: "takes the address of a reset in any capitals, and never a look-alike for it",
    async run(auth) {
      const { provider } = auth;
      const { email } = await withSecondStep(auth);
      // The Kelvin sign, which lower-cases to a plain "k".
      const lookAlike = `k${email}`.replace("k", "K");
      await provider.addAccount(`k${email}`);
      expect(await settled(provider.resetSecondStep(lookAlike))).toBe("rejected");
      expect(await provider.resetSecondStep(email.toUpperCase())).toBe(true);
    },
  },
];
