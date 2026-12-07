// Signing in with a code sent by email (docs/02-architecture.md, ADR-03).
// Whichever auth provider is used follows these.
import type { RateLimit } from "../ports";
import type { Role } from "./roles";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const SIGN_IN_CODE = { digits: 6, validSeconds: 10 * MINUTE, tries: 3 } as const;

// The second step: the tries one sign-in gets and how long it waits for them,
// and how many wrong tries in a row, over any sign-ins, lock an account's second
// step, and for how long.
export const SECOND_STEP = {
  tries: 5,
  validSeconds: 10 * MINUTE,
  wrongBeforeLock: 10,
  lockSeconds: 15 * MINUTE,
} as const;

// The longest any sign-in lasts. Using the app doesn't extend one.
export const LONGEST_SIGN_IN_SECONDS = 30 * DAY;
const ADMIN_SIGN_IN_SECONDS = 12 * HOUR;

// How long after signing in a person may still do what could take their account
// from them, such as moving it to another address, without signing in again.
export const RECENT_SIGN_IN_SECONDS = 30 * MINUTE;

// How long a sign-in lasts for someone holding these roles.
export const signInSeconds = (roles: ReadonlyArray<Role>) =>
  roles.includes("admin") ? ADMIN_SIGN_IN_SECONDS : LONGEST_SIGN_IN_SECONDS;

type Allowances = Readonly<{
  // From one client address, whoever it asks about.
  client: RateLimit;
  // For one person from one client address.
  fromClient: RateLimit;
  // For one person from anywhere: several times what one client may use, so that
  // nobody alone can use it up and shut that person out.
  anywhere: RateLimit;
}>;

// How often each step of signing in may be tried (docs/02 §4).
export const SIGN_IN_RATE_LIMITS = {
  codeRequest: {
    client: { max: 30, windowSeconds: HOUR },
    fromClient: { max: 5, windowSeconds: HOUR },
    anywhere: { max: 20, windowSeconds: HOUR },
  },
  codeCheck: {
    client: { max: 60, windowSeconds: HOUR },
    fromClient: { max: 10, windowSeconds: HOUR },
    anywhere: { max: 40, windowSeconds: HOUR },
  },
  secondStep: {
    client: { max: 60, windowSeconds: HOUR },
    fromClient: { max: 10, windowSeconds: HOUR },
    anywhere: { max: 40, windowSeconds: HOUR },
  },
} as const satisfies Readonly<Record<string, Allowances>>;
