// core's AuthProvider, kept by Better Auth (docs/02, ADR-03).
import { asciiAddress, type AuthProvider } from "@travelkind/core";
import { addressCalls } from "./address-calls";
import { cookiesFrom, requestHeaders } from "./cookies";
import { createBetterAuth, type BetterAuthSettings } from "./instance";
import { BETTER_AUTH } from "./name";
import { unlessRefused } from "./refusal";
import { secondStepCalls } from "./second-step-calls";
import { securityCalls } from "./security-calls";

export function createBetterAuthProvider(settings: BetterAuthSettings): AuthProvider {
  const auth = createBetterAuth(settings);

  // The library lower-cases addresses its own way, so it is only ever given one
  // that asciiAddress has passed.
  const accountOf = async (email: string) => {
    const { internalAdapter } = await auth.$context;
    return (await internalAdapter.findUserByEmail(email))?.user;
  };

  return {
    name: BETTER_AUTH,
    async addAccount(typed) {
      const email = asciiAddress(typed);
      const found = await accountOf(email);
      if (found) return found.id;
      const { internalAdapter } = await auth.$context;
      try {
        // No password, and an address not yet proven.
        const made = await internalAdapter.createUser(
          { email, name: "", emailVerified: false },
          { method: "email-otp" },
        );
        return made.id;
      } catch (error) {
        // Made meanwhile by another request.
        const made = await accountOf(email);
        if (made) return made.id;
        throw error;
      }
    },
    async newCode(typed) {
      const email = asciiAddress(typed);
      // The library would make a code for any address.
      if (!(await accountOf(email))) return undefined;
      return auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });
    },
    async signIn(typed, code) {
      const email = asciiAddress(typed);
      const answer = await unlessRefused(
        auth.api.signInEmailOTP({ body: { email, otp: code }, returnHeaders: true }),
      );
      if (!answer) return { outcome: "refused" };
      // The second step's plugin answers in place of the sign-in.
      const outcome = "twoFactorRedirect" in answer.response ? "second-step-needed" : "signed-in";
      return { outcome, cookies: cookiesFrom(answer.headers) };
    },
    async session(sent) {
      const found = await auth.api.getSession({ headers: requestHeaders(sent) });
      if (!found) return undefined;
      const { user, session } = found;
      return {
        subject: user.id,
        email: user.email,
        signedInAt: session.createdAt,
        secondStepSetUp: user.twoFactorEnabled === true,
      };
    },
    async signOut(sent) {
      const headers = requestHeaders(sent);
      // The library only logs a sign-in it could not end, and drops the cookie
      // all the same. Ended here, a failure is not taken for a sign-out.
      const found = await auth.api.getSession({ headers });
      if (found) {
        const { internalAdapter } = await auth.$context;
        await internalAdapter.deleteSession(found.session.token);
      }
      const answer = await auth.api.signOut({ headers, returnHeaders: true });
      return cookiesFrom(answer.headers);
    },
    ...secondStepCalls(auth),
    ...addressCalls(auth),
    ...securityCalls(auth),
  };
}
