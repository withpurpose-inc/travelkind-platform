// Moving an account to another address.
import { SIGN_IN_CODE, type SentCookies } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  keep,
  MINUTE,
  newAccount,
  newAddress,
  REFUSED,
  settled,
  signedIn,
  withSecondStep,
  wrongCode,
  type AuthSubject,
} from "./subject";

// A signed-in account, a new address and the code for it.
async function moving(auth: AuthSubject) {
  const account = await newAccount(auth);
  const held = await signedIn(auth, account.email);
  const to = newAddress();
  const code = await codeToMove(auth, held, to);
  return { ...account, held, to, code };
}

async function codeToMove({ provider }: AuthSubject, held: SentCookies, to: string) {
  const code = await provider.newAddressCode(held, to);
  expect(code).toBeDefined();
  return String(code);
}

export const ADDRESS_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "moves an account to a new address with the code, keeping who it is",
    async run(auth) {
      const { provider } = auth;
      const { email, subject, held, to, code } = await moving(auth);
      const cookies = await provider.changeAddress(held, to.toUpperCase(), code);
      expect(await provider.session(keep(held, cookies))).toMatchObject({ email: to, subject });
      expect(await provider.newCode(email)).toBeUndefined();
      expect(await provider.addAccount(to)).toBe(subject);
      await signedIn(auth, to);
      expect(await provider.addAccount(email)).not.toBe(subject);
    },
  },
  {
    name: "ends the account's other sign-ins as it moves it, and nobody else's",
    async run(auth) {
      const { provider } = auth;
      const { email, held, to, code } = await moving(auth);
      const elsewhere = await signedIn(auth, email);
      const other = await signedIn(auth, (await newAccount(auth)).email);
      const cookies = await provider.changeAddress(held, to, code);
      expect(await provider.session(keep(held, cookies))).toBeDefined();
      expect(await provider.session(elsewhere)).toBeUndefined();
      expect(await provider.session(other)).toBeDefined();
    },
  },
  {
    name: "keeps the second step of an account it moves",
    async run(auth) {
      const { provider } = auth;
      const { held } = await withSecondStep(auth);
      const to = newAddress();
      const cookies = await provider.changeAddress(held, to, await codeToMove(auth, held, to));
      expect(await provider.session(keep(held, cookies))).toMatchObject({
        email: to,
        secondStepSetUp: true,
      });
      const attempt = await provider.signIn(to, String(await provider.newCode(to)));
      expect(attempt.outcome).toBe("second-step-needed");
    },
  },
  {
    name: "gives no code for a new address without a sign-in, or for the address already held",
    async run(auth) {
      const { provider } = auth;
      const { email } = await newAccount(auth);
      const held = await signedIn(auth, email);
      expect(await provider.newAddressCode({}, newAddress())).toBeUndefined();
      expect(await provider.newAddressCode(held, email.toUpperCase())).toBeUndefined();
    },
  },
  {
    name: "gives no code for an address another account has been signed in to",
    async run(auth) {
      const { provider } = auth;
      const taken = await newAccount(auth);
      const theirs = await signedIn(auth, taken.email);
      const held = await signedIn(auth, (await newAccount(auth)).email);
      expect(await provider.newAddressCode(held, taken.email)).toBeUndefined();
      expect(await provider.session(theirs)).toMatchObject({ subject: taken.subject });
    },
  },
  {
    name: "lets an account move to an address whose own account was never signed in to",
    async run(auth) {
      const { provider } = auth;
      const registered = await newAccount(auth);
      const { email, subject } = await newAccount(auth);
      const held = await signedIn(auth, email);
      const code = await codeToMove(auth, held, registered.email);
      expect(await provider.changeAddress(held, registered.email, code)).toBeDefined();
      expect(await provider.addAccount(registered.email)).toBe(subject);
    },
  },
  {
    name: "does not move an account on a wrong code, and gives only so many tries",
    async run(auth) {
      const { provider } = auth;
      const { email, held, to, code } = await moving(auth);
      for (let tried = 0; tried < SIGN_IN_CODE.tries; tried += 1) {
        expect(await provider.changeAddress(held, to, wrongCode(code))).toBeUndefined();
      }
      expect(await provider.changeAddress(held, to, code)).toBeUndefined();
      expect(await provider.session(held)).toMatchObject({ email });
    },
  },
  {
    name: "takes a code for a new address only for that address and account, and once",
    async run(auth) {
      const { provider } = auth;
      const { held, to, code } = await moving(auth);
      const other = await signedIn(auth, (await newAccount(auth)).email);
      expect(await provider.changeAddress(other, to, code)).toBeUndefined();
      expect(await provider.changeAddress(held, newAddress(), code)).toBeUndefined();
      expect(await provider.changeAddress({}, to, code)).toBeUndefined();
      const after = keep(held, await provider.changeAddress(held, to, code));
      expect(await provider.session(after)).toMatchObject({ email: to });
      expect(await provider.changeAddress(after, to, code)).toBeUndefined();
    },
  },
  {
    name: "refuses a code for a new address once its time is up",
    async run(auth) {
      const { provider, pass } = auth;
      const { held, to, code } = await moving(auth);
      await pass(11 * MINUTE);
      expect(await provider.changeAddress(held, to, code)).toBeUndefined();
    },
  },
  {
    name: "never signs in with the code for a new address",
    async run(auth) {
      const { to, code } = await moving(auth);
      expect(await auth.provider.signIn(to, code)).toEqual(REFUSED);
    },
  },
  {
    name: "rejects a new address with a letter outside ASCII",
    async run(auth) {
      const { provider } = auth;
      const { email } = await newAccount(auth);
      const held = await signedIn(auth, email);
      // The Kelvin sign, which lower-cases to a plain "k".
      const lookAlike = `\u212A${newAddress()}`;
      expect(await settled(provider.newAddressCode(held, lookAlike))).toBe("rejected");
      expect(await settled(provider.changeAddress(held, lookAlike, "000000"))).toBe("rejected");
    },
  },
];
