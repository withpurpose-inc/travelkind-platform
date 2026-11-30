// How long a sign-in lasts, and what is kept about it.
import { LONGEST_SIGN_IN_SECONDS, signInSeconds, type Role } from "@travelkind/core";

export type RolesOf = (subject: string) => Promise<ReadonlyArray<Role>>;

// Using a sign-in doesn't extend it. The browser keeps the cookie as long as the
// longest one lasts, and the saved sign-in says when this one ends.
export const SESSION_OPTIONS = {
  expiresIn: LONGEST_SIGN_IN_SECONDS,
  disableSessionRefresh: true,
} as const;

type NewSession = Readonly<{ userId: string; createdAt: Date }>;

export const beforeSessionSaved = (rolesOf: RolesOf) => async (session: NewSession) => {
  const seconds = signInSeconds(await rolesOf(session.userId));
  return {
    data: {
      expiresAt: new Date(session.createdAt.getTime() + seconds * 1000),
      // Nothing needs them, so a person's address and browser are not kept.
      ipAddress: null,
      userAgent: null,
    },
  };
};
