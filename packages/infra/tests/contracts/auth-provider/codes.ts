// Accounts, and the codes that sign them in.
import { SIGN_IN_CODE } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "../contract";
import {
  codeFor,
  MINUTE,
  newAccount,
  newAddress,
  otherCodeFor,
  REFUSED,
  settled,
  wrongCode,
  type AuthSubject,
} from "./subject";

const { digits, tries, validSeconds } = SIGN_IN_CODE;

// Uses up all the tries a code has.
async function guess({ provider }: AuthSubject, email: string, code: string, times: number) {
  for (let attempt = 0; attempt < times; attempt += 1) {
    await expect(provider.signIn(email, wrongCode(code))).resolves.toEqual(REFUSED);
  }
}

export const CODE_CASES: ReadonlyArray<ContractCase<AuthSubject>> = [
  {
    name: "makes one account for an address, however often and in whatever capitals it is asked",
    async run({ provider }) {
      const email = newAddress();
      const asked = [email, email.toUpperCase(), email];
      const subjects = await Promise.all(asked.map((each) => provider.addAccount(each)));
      subjects.push(await provider.addAccount(email));
      expect(new Set(subjects).size).toBe(1);
      expect(subjects[0]).toMatch(/\S/);
      expect(await provider.addAccount(newAddress())).not.toBe(subjects[0]);
    },
  },
  {
    name: "never takes a letter outside ASCII for one inside it",
    async run(auth) {
      const email = `kate-${newAddress()}`;
      // The Kelvin sign, which lower-cases to a plain "k".
      const lookAlike = email.replace("k", "\u212A");
      await auth.provider.addAccount(email);
      const code = await codeFor(auth, email);
      expect(await settled(auth.provider.addAccount(lookAlike))).toBe("rejected");
      expect(await settled(auth.provider.newCode(lookAlike))).toBe("rejected");
      expect(await settled(auth.provider.signIn(lookAlike, code))).toBe("rejected");
      expect(await auth.provider.signIn(email, code)).toMatchObject({ outcome: "signed-in" });
    },
  },
  {
    name: "gives a code of the app's length to an account, and none to an address without one",
    async run(auth) {
      const { email } = await newAccount(auth);
      const shape = new RegExp(`^\\d{${digits}}$`);
      expect(await codeFor(auth, email)).toMatch(shape);
      expect(await codeFor(auth, email.toUpperCase())).toMatch(shape);
      expect(await auth.provider.newCode(newAddress())).toBeUndefined();
    },
  },
  {
    name: "makes no account by being asked for a code or given one",
    async run({ provider }) {
      const email = newAddress();
      expect(await provider.newCode(email)).toBeUndefined();
      expect(await provider.signIn(email, "0".repeat(digits))).toEqual(REFUSED);
      expect(await provider.newCode(email)).toBeUndefined();
    },
  },
  {
    name: "takes a code once, even when it is used several times at once",
    async run(auth) {
      const { email } = await newAccount(auth);
      const code = await codeFor(auth, email);
      const use = () => auth.provider.signIn(email, code);
      const attempts = await Promise.all([use(), use(), use()]);
      expect(attempts.filter(({ outcome }) => outcome === "signed-in")).toHaveLength(1);
      expect(await use()).toEqual(REFUSED);
    },
  },
  {
    name: `takes the right code until it has been tried wrongly ${tries} times`,
    async run(auth) {
      const { email } = await newAccount(auth);
      const first = await codeFor(auth, email);
      await guess(auth, email, first, tries - 1);
      expect(await auth.provider.signIn(email, first)).toMatchObject({ outcome: "signed-in" });
      const second = await codeFor(auth, email);
      await guess(auth, email, second, tries);
      expect(await auth.provider.signIn(email, second)).toEqual(REFUSED);
    },
  },
  {
    name: "takes a code for as long as it is valid, and no longer",
    async run(auth) {
      const { email } = await newAccount(auth);
      const first = await codeFor(auth, email);
      await auth.pass(validSeconds - MINUTE);
      expect(await auth.provider.signIn(email, first)).toMatchObject({ outcome: "signed-in" });
      const second = await codeFor(auth, email);
      await auth.pass(validSeconds + 1);
      expect(await auth.provider.signIn(email, second)).toEqual(REFUSED);
    },
  },
  {
    name: "replaces a code with a newer one, which has its own tries",
    async run(auth) {
      const { email } = await newAccount(auth);
      const first = await codeFor(auth, email);
      await guess(auth, email, first, tries);
      const second = await otherCodeFor(auth, email, first);
      expect(await auth.provider.signIn(email, first)).toEqual(REFUSED);
      expect(await auth.provider.signIn(email, second)).toMatchObject({ outcome: "signed-in" });
    },
  },
  {
    name: "takes a code only for the address it was given for",
    async run(auth) {
      const one = await newAccount(auth);
      const two = await newAccount(auth);
      const code = await codeFor(auth, one.email);
      await otherCodeFor(auth, two.email, code);
      expect(await auth.provider.signIn(two.email, code)).toEqual(REFUSED);
      expect(await auth.provider.signIn(one.email, code)).toMatchObject({ outcome: "signed-in" });
    },
  },
];
