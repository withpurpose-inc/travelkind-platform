// What an auth provider contract case works with, and the steps the cases share.
import { randomBytes } from "node:crypto";
import type {
  AuthProvider,
  Cookie,
  Role,
  SecondStepProof,
  SentCookies,
  SignInAttempt,
} from "@travelkind/core";
import { expect } from "vitest";

export type AuthSubject = Readonly<{
  // Set up to keep its cookies for an app reached over HTTPS.
  provider: AuthProvider;
  // Gives an account a role, as the app holds it.
  grant: (subject: string, role: Role) => Promise<void>;
  // Lets that much time pass.
  pass: (seconds: number) => Promise<void>;
  // What an authenticator app set up with the address shows now.
  authenticator: (setupUri: string) => string;
}>;

export const REFUSED = { outcome: "refused" } as const;
export const MINUTE = 60;
export const HOUR = 60 * MINUTE;

// An address no other case uses.
export const newAddress = () => `person-${randomBytes(6).toString("hex")}@example.test`;

// A code of the same shape that is not the right one.
export const wrongCode = (right: string) =>
  right.replace(/\d$/, (last) => String((Number(last) + 1) % 10));

// Whether a call was answered or refused with an error.
export const settled = <Answer>(call: Promise<Answer>) =>
  call.then(
    () => "answered",
    () => "rejected",
  );

// The session is there well before that long has passed, and gone just after.
export async function lastsFor(auth: AuthSubject, held: SentCookies, seconds: number) {
  await auth.pass(seconds - HOUR);
  expect(await auth.provider.session(held)).toBeDefined();
  await auth.pass(HOUR + 1);
  expect(await auth.provider.session(held)).toBeUndefined();
}

// What the browser holds once it has taken the cookies of an answer.
export function keep(held: SentCookies, cookies: ReadonlyArray<Cookie> = []): SentCookies {
  const jar = new Map(Object.entries(held));
  for (const { name, value, maxAgeSeconds } of cookies) {
    if (maxAgeSeconds === 0) jar.delete(name);
    else jar.set(name, value);
  }
  return Object.fromEntries(jar);
}

export const cookiesOf = (attempt: SignInAttempt) =>
  attempt.outcome === "refused" ? [] : attempt.cookies;

export async function newAccount({ provider }: AuthSubject) {
  const email = newAddress();
  return { email, subject: await provider.addAccount(email) };
}

export async function codeFor({ provider }: AuthSubject, email: string) {
  const code = await provider.newCode(email);
  expect(code).toBeDefined();
  return String(code);
}

// More askings than chance needs to give a code not yet seen.
const ASKINGS = 20;

// A code that differs from each of these, by asking until one does.
export async function otherCodeFor(auth: AuthSubject, email: string, ...taken: string[]) {
  let code = await codeFor(auth, email);
  for (let asked = 1; asked < ASKINGS && taken.includes(code); asked += 1) {
    code = await codeFor(auth, email);
  }
  expect(taken).not.toContain(code);
  return code;
}

async function attempted(auth: AuthSubject, email: string, outcome: SignInAttempt["outcome"]) {
  const attempt = await auth.provider.signIn(email, await codeFor(auth, email));
  expect(attempt.outcome).toBe(outcome);
  return keep({}, cookiesOf(attempt));
}

// What a browser holds after signing in.
export const signedIn = (auth: AuthSubject, email: string) => attempted(auth, email, "signed-in");

// What a browser holds while its sign-in waits for the second step.
export const awaiting = (auth: AuthSubject, email: string) =>
  attempted(auth, email, "second-step-needed");

// A new account, signed in, with its second step begun but not confirmed.
export async function begun(auth: AuthSubject) {
  const account = await newAccount(auth);
  const held = await signedIn(auth, account.email);
  const setup = await auth.provider.startSecondStep(held);
  expect(setup).toBeDefined();
  const { setupUri = "", backupCodes = [] } = setup ?? {};
  return { ...account, held, setupUri, backupCodes };
}

// The same, with the second step set up.
export async function withSecondStep(auth: AuthSubject) {
  const account = await begun(auth);
  const { provider, authenticator } = auth;
  const cookies = await provider.confirmSecondStep(account.held, authenticator(account.setupUri));
  expect(cookies).toBeDefined();
  return { ...account, held: keep(account.held, cookies) };
}

export const byAuthenticator = (auth: AuthSubject, setupUri: string): SecondStepProof => ({
  kind: "authenticator",
  code: auth.authenticator(setupUri),
});

export const wrongProof = (auth: AuthSubject, setupUri: string): SecondStepProof => ({
  kind: "authenticator",
  code: wrongCode(auth.authenticator(setupUri)),
});
