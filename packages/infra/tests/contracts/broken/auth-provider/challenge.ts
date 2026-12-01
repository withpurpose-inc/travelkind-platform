// Providers that get the second step of a sign-in wrong, one way each.
import { SECOND_STEP, type AuthProvider, type SecondStepProof } from "@travelkind/core";
import type { AuthSubject } from "../../auth-provider/subject";
import type { Create } from "../../contract";
import { broken, faulty, type Break } from "./broken";

const { tries, wrongBeforeLock } = SECOND_STEP;

const asksNothingMore: Break = (real) => ({
  async signIn(email, code) {
    const attempt = await real.signIn(email, code);
    return attempt.outcome === "refused" ? attempt : { ...attempt, outcome: "signed-in" };
  },
});

const passesNobody: Break = () => ({ passSecondStep: async () => undefined });

const passesAnybody: Break = (real) => ({
  passSecondStep: async (sent, proof) => (await real.passSecondStep(sent, proof)) ?? [],
});

// Knows what the latest authenticator shows, and hands each proof to `use`.
function knowing(
  use: (real: AuthProvider, shown: () => SecondStepProof) => AuthProvider["passSecondStep"],
): Break {
  return (real, { authenticator }) => {
    let setupUri = "";
    return {
      async startSecondStep(sent) {
        const setup = await real.startSecondStep(sent);
        setupUri = setup?.setupUri ?? setupUri;
        return setup;
      },
      passSecondStep: use(real, () => ({ kind: "authenticator", code: authenticator(setupUri) })),
    };
  };
}

// A backup code used before does what the authenticator would.
const reusesBackups = knowing((real, shown) => {
  const used = new Set<string>();
  return async (sent, proof) => {
    const again = proof.kind === "backup" && used.has(proof.code);
    used.add(proof.code);
    return real.passSecondStep(sent, again ? shown() : proof);
  };
});

// Wrong codes never reach the provider, so none is counted.
const countsNothing = knowing((real, shown) => async (sent, proof) => {
  const wrong = proof.kind === "authenticator" && proof.code !== shown().code;
  return wrong ? undefined : real.passSecondStep(sent, proof);
});

// Counts every wrong try towards the lock, whatever came between.
const neverForgets: Break = (real) => {
  let wrong = 0;
  return {
    async passSecondStep(sent, proof) {
      if (wrong >= wrongBeforeLock) return undefined;
      const cookies = await real.passSecondStep(sent, proof);
      if (!cookies) wrong += 1;
      return cookies;
    },
  };
};

export const BROKEN_CHALLENGE: Readonly<Record<string, Create<AuthSubject>>> = {
  "opens no session by an emailed code alone once the second step is set up":
    broken(asksNothingMore),
  "signs in once when the authenticator's code is right": broken(passesNobody),
  "passes the second step only for a sign-in that waits for it": broken(passesAnybody),
  "takes each backup code once": broken(reusesBackups),
  [`gives one sign-in ${tries} wrong tries at the second step`]: broken(countsNothing),
  "waits for the second step only so long": faulty({ timeStands: true }),
  "locks an account's second step for a while after too many wrong tries in a row":
    broken(countsNothing),
  "counts towards the lock only wrong tries in a row": broken(neverForgets),
  "gives a sign-in that passed the second step the same length": faulty({ rolesUnknown: true }),
};
