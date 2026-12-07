// Signing in with a code sent by email. There are no passwords.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac } from "node:crypto";
import { SIGN_IN_CODE } from "@travelkind/core";
import { emailOTP } from "better-auth/plugins/email-otp";

// The library makes the code for a new address only as it hands it to a sender,
// so the sender hands it back to whoever asked.
const asking = new AsyncLocalStorage<(code: string) => void>();

export async function codeSentBy(ask: () => Promise<unknown>): Promise<string | undefined> {
  let sent: string | undefined;
  await asking.run((code) => (sent = code), ask);
  return sent;
}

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
    changeEmail: { enabled: true },
    // The app sends the codes itself, so that it knows one was queued.
    sendVerificationOTP: async ({ otp, type }) => {
      const take = asking.getStore();
      if (type !== "change-email" || !take) throw new Error("The app sends sign-in codes itself");
      take(otp);
    },
  });
