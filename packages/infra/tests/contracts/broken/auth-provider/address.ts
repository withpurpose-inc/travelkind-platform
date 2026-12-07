// Providers that get moving an account wrong, one way each.
import type { Create } from "../../contract";
import type { AuthSubject } from "../../auth-provider/subject";
import { broken, SOMEONE, type Break } from "./broken";

// Says it is done, and moves nothing.
const movesNothing: Break = () => ({ changeAddress: async () => [] });

// Gives a code to whoever asks, for any address.
const alwaysGivesCodes: Break = () => ({ newAddressCode: async () => "000000" });

// Never gives one.
const givesNone: Break = () => ({ newAddressCode: async () => undefined });

// Moves the account whatever code it is given, to wherever it is asked.
const takesAnything: Break = (real) => ({
  async changeAddress(sent, email, code) {
    const right = await real.newAddressCode(sent, email);
    return real.changeAddress(sent, email, right ?? code);
  },
});

// Answers a refusal with cookies all the same.
const neverRefuses: Break = (real) => ({
  async changeAddress(sent, email, code) {
    return (await real.changeAddress(sent, email, code)) ?? [];
  },
});

// The code for the new address signs in too.
const signsInWithIt: Break = () => ({
  signIn: async () => ({ outcome: "signed-in", cookies: [] }),
});

// Lower-cases letters outside ASCII too.
const lowerCases: Break = (real) => ({
  newAddressCode: (sent, email) => real.newAddressCode(sent, email.toLowerCase()),
});

// Ends the account's every sign-in, this one too.
const endsThisOneToo: Break = (real) => ({
  async changeAddress(sent, email, code) {
    const cookies = await real.changeAddress(sent, email, code);
    await real.signOut(sent);
    return cookies;
  },
});

// Loses the second step on the way.
const dropsTheStep: Break = (real) => ({
  async changeAddress(sent, email, code) {
    const cookies = await real.changeAddress(sent, email, code);
    await real.resetSecondStep(email);
    return cookies;
  },
  session: async (sent) => (await real.session(sent)) ?? SOMEONE,
});

export const BROKEN_ADDRESS: Readonly<Record<string, Create<AuthSubject>>> = {
  "moves an account to a new address with the code, keeping who it is": broken(movesNothing),
  "ends the account's other sign-ins as it moves it, and nobody else's": broken(endsThisOneToo),
  "keeps the second step of an account it moves": broken(dropsTheStep),
  "gives no code for a new address without a sign-in, or for the address already held":
    broken(alwaysGivesCodes),
  "gives no code for an address another account has been signed in to": broken(alwaysGivesCodes),
  "lets an account move to an address whose own account was never signed in to": broken(givesNone),
  "does not move an account on a wrong code, and gives only so many tries": broken(takesAnything),
  "takes a code for a new address only for that address and account, and once":
    broken(neverRefuses),
  "refuses a code for a new address once its time is up": broken(neverRefuses),
  "never signs in with the code for a new address": broken(signsInWithIt),
  "rejects a new address with a letter outside ASCII": broken(lowerCases),
};
