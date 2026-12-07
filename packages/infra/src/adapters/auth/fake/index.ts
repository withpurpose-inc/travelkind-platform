// The in-memory auth provider, for tests and development without a real one. It
// keeps its accounts only as long as the process runs.
import { randomUUID } from "node:crypto";
import { asciiAddress, SECOND_STEP, SIGN_IN_CODE, type AuthProvider } from "@travelkind/core";
import { FAKE } from "../../fake-provider";
import { fakeAddress } from "./address";
import { newDigits } from "./digits";
import { fakeSecondStep } from "./second-step";
import { fakeSecurity } from "./security";
import {
  CHALLENGE_COOKIE,
  cookie,
  createState,
  dropped,
  SESSION_COOKIE,
  type FakeAuthDependencies,
} from "./state";

export { fakeAuthenticatorCode } from "./second-step";

const REFUSED = { outcome: "refused" } as const;

export function createFakeAuthProvider(dependencies: FakeAuthDependencies): AuthProvider {
  const state = createState(dependencies);
  const accountOf = (email: string) => state.accounts.get(asciiAddress(email));

  return {
    name: FAKE,
    async addAccount(typed) {
      const email = asciiAddress(typed);
      const account = state.accounts.get(email) ?? { subject: randomUUID(), email };
      state.accounts.set(email, account);
      return account.subject;
    },
    async newCode(email) {
      const account = accountOf(email);
      if (!account) return undefined;
      const expiresAt = state.now() + SIGN_IN_CODE.validSeconds * 1000;
      account.code = { digits: newDigits(), expiresAt, wrong: 0 };
      return account.code.digits;
    },
    async signIn(email, digits) {
      const account = accountOf(email);
      const code = account?.code;
      if (!account || !code || state.now() >= code.expiresAt) return REFUSED;
      if (code.wrong >= SIGN_IN_CODE.tries) return REFUSED;
      if (code.digits !== digits) {
        code.wrong += 1;
        return REFUSED;
      }
      // Gone before anything is waited for, so that it is used once.
      account.code = undefined;
      account.proven = true;
      if (!account.secondStep?.confirmed) {
        return { outcome: "signed-in", cookies: [await state.signIn(account)] };
      }
      const waiting = randomUUID();
      const expiresAt = state.now() + SECOND_STEP.validSeconds * 1000;
      state.challenges.set(waiting, { account, expiresAt, wrong: 0 });
      const challenge = cookie(CHALLENGE_COOKIE, waiting, SECOND_STEP.validSeconds);
      return { outcome: "second-step-needed", cookies: [challenge] };
    },
    async session(sent) {
      const session = state.live(sent);
      if (!session) return undefined;
      const { subject, email, secondStep } = session.account;
      return {
        subject,
        email,
        signedInAt: new Date(session.signedInAt),
        secondStepSetUp: secondStep?.confirmed === true,
      };
    },
    async signOut(sent) {
      state.end(sent);
      return [dropped(SESSION_COOKIE)];
    },
    ...fakeSecondStep(state),
    ...fakeAddress(state),
    ...fakeSecurity(state),
  };
}
