// Providers that get the setting up of a second step wrong, one way each.
import type { SecondStepSetup, SentCookies } from "@travelkind/core";
import { cookiesOf, keep, type AuthSubject } from "../../auth-provider/subject";
import type { Create } from "../../contract";
import { broken, SOMEONE, type Break } from "./broken";

const NOTHING: SecondStepSetup = { setupUri: "otpauth://totp/none", backupCodes: [] };

const startsForAnyone: Break = (real) => ({
  startSecondStep: async (sent) => (await real.startSecondStep(sent)) ?? NOTHING,
});

const countsAtOnce: Break = (real, { authenticator }) => ({
  async startSecondStep(sent) {
    const setup = await real.startSecondStep(sent);
    if (setup) await real.confirmSecondStep(sent, authenticator(setup.setupUri));
    return setup;
  },
});

const startsOnce: Break = (real) => {
  const started = new Set<string>();
  return {
    async startSecondStep(sent) {
      const browser = JSON.stringify(sent);
      if (started.has(browser)) return undefined;
      started.add(browser);
      return real.startSecondStep(sent);
    },
  };
};

// Each reading names a new time.
const forgetsWhen: Break = (real) => {
  let reading = 0;
  return {
    async session(sent) {
      const session = await real.session(sent);
      return session && { ...session, signedInAt: new Date((reading += 1)) };
    },
  };
};

// Goes on answering for every browser that has signed in.
const keepsSessions: Break = (real) => {
  const browsers = new Set<string>();
  const nameOf = (sent: SentCookies) => JSON.stringify(sent);
  return {
    async signIn(email, code) {
      const attempt = await real.signIn(email, code);
      browsers.add(nameOf(keep({}, cookiesOf(attempt))));
      return attempt;
    },
    session: async (sent) =>
      (await real.session(sent)) ?? (browsers.has(nameOf(sent)) ? SOMEONE : undefined),
  };
};

export const BROKEN_SETUP: Readonly<Record<string, Create<AuthSubject>>> = {
  "sets up a second step only for someone signed in": broken(startsForAnyone),
  "does not let a sign-in waiting for the second step set it up or confirm it":
    broken(startsForAnyone),
  "counts a second step only once a code from the authenticator confirms it": broken(countsAtOnce),
  "can start a second step again until it is confirmed": broken(startsOnce),
  "sets up a second step only once": broken(startsForAnyone),
  "counts a sign-in's end again, from when it began, as its second step is set up":
    broken(forgetsWhen),
  "ends the account's other sign-ins when its second step is set up": broken(keepsSessions),
};
