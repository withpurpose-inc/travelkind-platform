// Signing in with a code sent by email. There are no passwords.
import { createHmac } from "node:crypto";
import { SIGN_IN_CODE } from "@travelkind/core";
import { emailOTP } from "better-auth/plugins/email-otp";

export const codeSignIn = (secret: string) =>
  emailOTP({
    otpLength: SIGN_IN_CODE.digits,
    expiresIn: SIGN_IN_CODE.validSeconds,
    allowedAttempts: SIGN_IN_CODE.tries,
    // Keyed with the app's secret: a plain hash of so few digits can be guessed
    // at once by whoever reads the table.
    storeOTP: {
      hash: async (code) => createHmac("sha256", secret).update(code).digest("base64url"),
    },
    // Signing in never makes an account: each one has a role chosen when it was
    // registered.
    disableSignUp: true,
    // The app sends the codes itself, so that it knows one was queued. The
    // library insists on a sender, which nothing of the app's calls.
    sendVerificationOTP: async () => {
      throw new Error("The app sends sign-in codes itself");
    },
  });
