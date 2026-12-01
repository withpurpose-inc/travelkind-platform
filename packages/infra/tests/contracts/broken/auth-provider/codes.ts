// Providers that get accounts or codes wrong, one way each.
import { randomUUID } from "node:crypto";
import { SIGN_IN_CODE, type AuthProvider, type SignInAttempt } from "@travelkind/core";
import type { Create } from "../../contract";
import { REFUSED, type AuthSubject } from "../../auth-provider/subject";
import { broken, faulty, type Break } from "./broken";

const forgetsAccounts: Break = (real) => ({
  async addAccount(email) {
    await real.addAccount(email);
    return randomUUID();
  },
});

// Lower-cases letters outside ASCII too.
const lowerCases: Break = (real) => ({
  addAccount: (email) => real.addAccount(email.toLowerCase()),
  newCode: (email) => real.newCode(email.toLowerCase()),
  signIn: (email, code) => real.signIn(email.toLowerCase(), code),
});

const codesForAnyone: Break = (real) => ({
  newCode: async (email) => (await real.newCode(email)) ?? "0".repeat(SIGN_IN_CODE.digits),
});

const makesAccounts: Break = (real) => ({
  async signIn(email, code) {
    await real.addAccount(email);
    return real.signIn(email, code);
  },
});

const replays: Break = (real) => {
  const done = new Map<string, SignInAttempt>();
  return {
    async signIn(email, code) {
      const key = `${email} ${code}`;
      const before = done.get(key);
      if (before) return before;
      const attempt = await real.signIn(email, code);
      if (attempt.outcome !== "refused") done.set(key, attempt);
      return attempt;
    },
  };
};

// Notes every code it gives, by address, and hands each sign-in to `use`.
function noting(
  use: (real: AuthProvider, given: Map<string, string[]>) => AuthProvider["signIn"],
): Break {
  return (real) => {
    const given = new Map<string, string[]>();
    return {
      async newCode(email) {
        const code = await real.newCode(email);
        if (code) given.set(email, [...(given.get(email) ?? []), code]);
        return code;
      },
      signIn: use(real, given),
    };
  };
}

// Wrong codes never reach the provider, so none is counted.
const countsNothing = noting(
  (real, given) => async (email, code) =>
    given.get(email)?.at(-1) === code ? real.signIn(email, code) : REFUSED,
);

// An earlier code of the address does for the latest one.
const keepsOldCodes = noting((real, given) => async (email, code) => {
  const codes = given.get(email) ?? [];
  return real.signIn(email, codes.includes(code) ? (codes.at(-1) ?? code) : code);
});

// A code given to anyone does for this address's own.
const sharesCodes = noting((real, given) => async (email, code) => {
  const anyones = [...given.values()].flat().includes(code);
  return real.signIn(email, anyones ? (given.get(email)?.at(-1) ?? code) : code);
});

export const BROKEN_CODES: Readonly<Record<string, Create<AuthSubject>>> = {
  "makes one account for an address, however often and in whatever capitals it is asked":
    broken(forgetsAccounts),
  "never takes a letter outside ASCII for one inside it": broken(lowerCases),
  "gives a code of the app's length to an account, and none to an address without one":
    broken(codesForAnyone),
  "makes no account by being asked for a code or given one": broken(makesAccounts),
  "takes a code once, even when it is used several times at once": broken(replays),
  [`takes the right code until it has been tried wrongly ${SIGN_IN_CODE.tries} times`]:
    broken(countsNothing),
  "takes a code for as long as it is valid, and no longer": faulty({ timeStands: true }),
  "replaces a code with a newer one, which has its own tries": broken(keepsOldCodes),
  "takes a code only for the address it was given for": broken(sharesCodes),
};
