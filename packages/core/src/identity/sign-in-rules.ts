// Signing in with a code sent by email (docs/02-architecture.md, ADR-03).
// Whichever auth provider is used follows these.
import type { Role } from "./roles";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const SIGN_IN_CODE = { digits: 6, validSeconds: 10 * MINUTE, tries: 3 } as const;

// The longest any sign-in lasts. Using the app doesn't extend one.
export const LONGEST_SIGN_IN_SECONDS = 30 * DAY;
const ADMIN_SIGN_IN_SECONDS = 12 * HOUR;

// How long a sign-in lasts for someone holding these roles.
export const signInSeconds = (roles: ReadonlyArray<Role>) =>
  roles.includes("admin") ? ADMIN_SIGN_IN_SECONDS : LONGEST_SIGN_IN_SECONDS;
