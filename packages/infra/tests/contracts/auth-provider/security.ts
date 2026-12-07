// What a signed-in person does to keep their account safe.
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  awaiting,
  byAuthenticator,
  newAccount,
  signedIn,
  withSecondStep,
  wrongProof,
  type AuthSubject,
} from "./subject";

const backup = (code: string) => ({ kind: "backup" as const, code });

// Whether a waiting sign-in gets through with the proof.
async function passes(auth: AuthSubject, email: string, code: string) {
  const waiting = await awaiting(auth, email);
  return (await auth.provider.passSecondStep(waiting, backup(code))) !== undefined;
}

export const SECURITY_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "ends an account's other sign-ins, keeping this one and everyone else's",
    async run(auth) {
      const { provider } = auth;
      const { email } = await newAccount(auth);
      const held = await signedIn(auth, email);
      const elsewhere = await signedIn(auth, email);
      const other = await signedIn(auth, (await newAccount(auth)).email);
      expect(await provider.endOtherSessions(held)).toBe(true);
      expect(await provider.session(held)).toBeDefined();
      expect(await provider.session(elsewhere)).toBeUndefined();
      expect(await provider.session(other)).toBeDefined();
    },
  },
  {
    name: "ends nothing without a sign-in",
    async run(auth) {
      expect(await auth.provider.endOtherSessions({})).toBe(false);
    },
  },
  {
    name: "gives new backup codes on the authenticator's code, and the old ones stop working",
    async run(auth) {
      const { provider } = auth;
      const { email, held, setupUri, backupCodes } = await withSecondStep(auth);
      const fresh = await provider.renewBackupCodes(held, byAuthenticator(auth, setupUri));
      expect(fresh?.length).toBe(backupCodes.length);
      expect(fresh?.filter((code) => backupCodes.includes(code))).toEqual([]);
      expect(await passes(auth, email, backupCodes[0])).toBe(false);
      expect(await passes(auth, email, fresh?.[0] ?? "")).toBe(true);
      expect(await provider.session(held)).toBeDefined();
    },
  },
  {
    name: "takes a backup code as the proof, and spends it",
    async run(auth) {
      const { provider } = auth;
      const { held, backupCodes } = await withSecondStep(auth);
      expect(await provider.renewBackupCodes(held, backup(backupCodes[0]))).toBeDefined();
      expect(await provider.removeSecondStep(held, backup(backupCodes[0]))).toBe(false);
    },
  },
  {
    name: "changes nothing of a second step on a wrong proof",
    async run(auth) {
      const { provider } = auth;
      const { email, held, setupUri, backupCodes } = await withSecondStep(auth);
      for (const proof of [wrongProof(auth, setupUri), backup("not-a-code")]) {
        expect(await provider.renewBackupCodes(held, proof)).toBeUndefined();
        expect(await provider.removeSecondStep(held, proof)).toBe(false);
      }
      expect(await provider.session(held)).toMatchObject({ secondStepSetUp: true });
      expect(await passes(auth, email, backupCodes[0])).toBe(true);
    },
  },
  {
    name: "has no second step to change without one, or without a sign-in",
    async run(auth) {
      const { provider } = auth;
      const plain = await signedIn(auth, (await newAccount(auth)).email);
      const { setupUri } = await withSecondStep(auth);
      const proof = byAuthenticator(auth, setupUri);
      for (const held of [plain, {}]) {
        expect(await provider.renewBackupCodes(held, proof)).toBeUndefined();
        expect(await provider.removeSecondStep(held, proof)).toBe(false);
      }
    },
  },
  {
    name: "takes a second step away on its owner's proof, so that a new one is set up",
    async run(auth) {
      const { provider } = auth;
      const { email, held, setupUri } = await withSecondStep(auth);
      const waiting = await awaiting(auth, email);
      expect(await provider.removeSecondStep(held, byAuthenticator(auth, setupUri))).toBe(true);
      expect(await provider.session(held)).toMatchObject({ secondStepSetUp: false });
      const old = byAuthenticator(auth, setupUri);
      expect(await provider.passSecondStep(waiting, old)).toBeUndefined();
      const fresh = await provider.startSecondStep(held);
      expect(fresh?.setupUri).toBeDefined();
      expect(fresh?.setupUri).not.toBe(setupUri);
    },
  },
];
