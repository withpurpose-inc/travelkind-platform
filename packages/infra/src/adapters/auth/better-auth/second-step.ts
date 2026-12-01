// The second step of signing in: a code from an authenticator app, or a backup
// code.
import { SECOND_STEP } from "@travelkind/core";
import { twoFactor } from "better-auth/plugins/two-factor";

// The library asks for the second step only after a password sign-in. This app
// signs in with an emailed code, so the library's own challenge runs after that.
const CODE_SIGN_IN_PATH = "/sign-in/email-otp";

type Settings = Readonly<{ table: string; issuer: string }>;

export function secondStep({ table, issuer }: Settings) {
  const plugin = twoFactor({
    allowPasswordless: true,
    twoFactorTable: table,
    issuer,
    // The tries one sign-in gets are fixed in the library, which a test holds to
    // core's number.
    twoFactorCookieMaxAge: SECOND_STEP.validSeconds,
    accountLockout: {
      maxFailedAttempts: SECOND_STEP.wrongBeforeLock,
      durationSeconds: SECOND_STEP.lockSeconds,
    },
  });
  const after = plugin.hooks.after.map(({ matcher, handler }) => ({
    handler,
    matcher: (context: Parameters<typeof matcher>[0]) =>
      context.path === CODE_SIGN_IN_PATH || matcher(context),
  }));
  return { ...plugin, hooks: { after } };
}
