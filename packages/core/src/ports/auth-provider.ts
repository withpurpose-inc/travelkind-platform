// Signing people in, through whichever auth provider is configured (ADR-03).
// What a provider keeps about a person stays inside its adapter. The app's own
// users, roles, messages and rate limits are not the provider's.

// A cookie the browser is to keep, or with a maxAgeSeconds of 0 to drop. The
// value is as the app reads it back: whoever sets the cookie encodes it.
export type Cookie = Readonly<{
  name: string;
  value: string;
  // Left out, the browser keeps it until it is closed.
  maxAgeSeconds?: number;
  path: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict" | "none";
}>;

// The cookies a browser sent with its request, by name.
export type SentCookies = Readonly<Record<string, string>>;

export type ProviderSession = Readonly<{
  // The provider's own ID for the account (auth_identity).
  subject: string;
  email: string;
  signedInAt: Date;
  // Whether the account has a second step. Where it has, each of its sessions
  // has passed it.
  secondStepSetUp: boolean;
}>;

// A refusal never says why: the reason would show whether an address has an
// account.
export type SignInAttempt =
  | Readonly<{ outcome: "refused" }>
  | Readonly<{ outcome: "signed-in" | "second-step-needed"; cookies: ReadonlyArray<Cookie> }>;

// What a second step can be passed with: the authenticator app, or a backup code.
export const SECOND_STEP_PROOF_KINDS = ["authenticator", "backup"] as const;

export type SecondStepProof = Readonly<{
  kind: (typeof SECOND_STEP_PROOF_KINDS)[number];
  code: string;
}>;

export type SecondStepSetup = Readonly<{
  // The otpauth address an authenticator app reads.
  setupUri: string;
  // Each works once, in place of the authenticator.
  backupCodes: ReadonlyArray<string>;
}>;

// The numbers are core's, in identity/sign-in-rules.ts, and
// infra/tests/contracts/auth-provider/ is what an adapter must do. Each method
// given an address takes it in any capitals, and rejects one with a letter
// outside ASCII.
export interface AuthProvider {
  // Names the provider in auth_identity.
  readonly name: string;
  // Makes the address's account where there is none, and answers with its ID.
  addAccount(email: string): Promise<string>;
  // A new code for the address's account, replacing the one before, or nothing
  // where there is no account. The app sends it.
  newCode(email: string): Promise<string | undefined>;
  // Never makes an account.
  signIn(email: string, code: string): Promise<SignInAttempt>;
  // The browser's session, while it lasts: as long as core's signInSeconds gives
  // for the roles held when it was opened. Using it doesn't extend it.
  session(sent: SentCookies): Promise<ProviderSession | undefined>;
  // Ends the browser's session, and answers with the cookies to drop.
  signOut(sent: SentCookies): Promise<ReadonlyArray<Cookie>>;
  // Nothing without a session, or once the second step is set up.
  startSecondStep(sent: SentCookies): Promise<SecondStepSetup | undefined>;
  // Sets the second step up and ends the account's other sessions. This one
  // keeps when it began, and ends as long after that as the roles now held
  // allow. Nothing without a session, with nothing started, once set up, or when
  // the code is refused.
  confirmSecondStep(sent: SentCookies, code: string): Promise<ReadonlyArray<Cookie> | undefined>;
  // Completes a sign-in that needs the second step. Nothing when refused.
  passSecondStep(
    sent: SentCookies,
    proof: SecondStepProof,
  ): Promise<ReadonlyArray<Cookie> | undefined>;
  // For an operator who is sure the person lost the device and the backup codes:
  // takes the second step away and ends every sign-in of the account, those
  // waiting for the step too, so that a code signs it in alone and it sets a
  // new one up. Whether the account had one set up: false for one without, and
  // for an address with no account.
  resetSecondStep(email: string): Promise<boolean>;
  // A code showing that the signed-in person reads the address they want in
  // place of theirs, replacing the one before. The app sends it. Nothing without
  // a session, for the address they have, or where another account that has been
  // signed in to has it: one that never was does not hold an address.
  newAddressCode(sent: SentCookies, email: string): Promise<string | undefined>;
  // Moves the account to the address the code was asked for, keeping its ID and
  // second step, and ends its other sign-ins. Nothing when refused: a code is
  // good as long as a sign-in code is, for as many tries, for that account and
  // address only.
  changeAddress(
    sent: SentCookies,
    email: string,
    code: string,
  ): Promise<ReadonlyArray<Cookie> | undefined>;
  // Ends each of the account's sign-ins but this one. False without a session.
  endOtherSessions(sent: SentCookies): Promise<boolean>;
  // New backup codes in place of the old, for a signed-in account that proves
  // its second step again. Nothing without a session or a second step, or when
  // the proof is refused. A backup code used as proof is spent. Wrong proofs are
  // not counted here: the app limits them.
  renewBackupCodes(
    sent: SentCookies,
    proof: SecondStepProof,
  ): Promise<ReadonlyArray<string> | undefined>;
  // Takes the second step away on the same proof, for its owner to set up a new
  // one, and ends the account's other sign-ins. This one stays. False when
  // refused.
  removeSecondStep(sent: SentCookies, proof: SecondStepProof): Promise<boolean>;
}
