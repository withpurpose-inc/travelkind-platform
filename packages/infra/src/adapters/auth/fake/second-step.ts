// The second step, in memory. Its "authenticator" shows the secret itself.
import { randomUUID } from "node:crypto";
import { asciiAddress, SECOND_STEP, type AuthProvider } from "@travelkind/core";
import { newDigits } from "./digits";
import { CHALLENGE_COOKIE, dropped, type State } from "./state";

const BACKUP_CODES = 10;
const SETUP_URI = "otpauth://totp/fake?secret=";

export const fakeAuthenticatorCode = (setupUri: string) =>
  String(new URL(setupUri).searchParams.get("secret"));

type SecondStep = Pick<
  AuthProvider,
  "startSecondStep" | "confirmSecondStep" | "passSecondStep" | "resetSecondStep"
>;

export const fakeSecondStep = (state: State): SecondStep => ({
  async startSecondStep(sent) {
    const account = state.live(sent)?.account;
    if (!account || account.secondStep?.confirmed) return undefined;
    const secret = newDigits();
    const backupCodes = Array.from({ length: BACKUP_CODES }, () => randomUUID());
    account.secondStep = {
      secret,
      backupCodes: new Set(backupCodes),
      confirmed: false,
      wrong: 0,
      lockedUntil: 0,
    };
    return { setupUri: `${SETUP_URI}${secret}`, backupCodes };
  },
  async confirmSecondStep(sent, code) {
    const session = state.live(sent);
    const step = session?.account.secondStep;
    if (!session || !step || step.confirmed || step.secret !== code) return undefined;
    step.confirmed = true;
    state.endAll(session.account);
    // The same sign-in, under a new cookie.
    return [await state.signIn(session.account, session.signedInAt)];
  },
  async passSecondStep(sent, proof) {
    const waiting = sent[CHALLENGE_COOKIE];
    const challenge = state.challenges.get(waiting);
    const step = challenge?.account.secondStep;
    const time = state.now();
    if (!challenge || !step || time >= challenge.expiresAt) return undefined;
    if (challenge.wrong >= SECOND_STEP.tries || time < step.lockedUntil) return undefined;
    const right =
      proof.kind === "backup" ? step.backupCodes.delete(proof.code) : proof.code === step.secret;
    if (!right) {
      challenge.wrong += 1;
      step.wrong += 1;
      if (step.wrong >= SECOND_STEP.wrongBeforeLock) {
        step.lockedUntil = time + SECOND_STEP.lockSeconds * 1000;
        step.wrong = 0;
      }
      return undefined;
    }
    step.wrong = 0;
    // Gone before anything is waited for, so that it is passed once.
    state.challenges.delete(waiting);
    return [await state.signIn(challenge.account), dropped(CHALLENGE_COOKIE)];
  },
  async resetSecondStep(email) {
    const account = state.accounts.get(asciiAddress(email));
    if (!account?.secondStep?.confirmed) return false;
    // A sign-in waiting for the step finds none to pass.
    account.secondStep = undefined;
    state.endAll(account);
    return true;
  },
});
