// Moving an account to another address, as core's AuthProvider asks.
import { asciiAddress, type AuthProvider } from "@travelkind/core";
import { codeSentBy } from "./code-sign-in";
import { cookiesFrom, requestHeaders } from "./cookies";
import { endSessions } from "./end-sessions";
import type { BetterAuth } from "./instance";
import { unlessRefused } from "./refusal";

export function addressCalls(
  auth: BetterAuth,
): Pick<AuthProvider, "newAddressCode" | "changeAddress"> {
  return {
    async newAddressCode(sent, typed) {
      const newEmail = asciiAddress(typed);
      const headers = requestHeaders(sent);
      const found = await auth.api.getSession({ headers });
      if (!found || found.user.email === newEmail) return undefined;
      const { internalAdapter } = await auth.$context;
      const other = (await internalAdapter.findUserByEmail(newEmail))?.user;
      // Registering makes an account before the address is proven. The library
      // would count it as holding the address.
      if (other && !other.emailVerified) await internalAdapter.deleteUser(other.id);
      // The library sends nothing for an address that is held.
      return codeSentBy(() =>
        unlessRefused(auth.api.requestEmailChangeEmailOTP({ body: { newEmail }, headers })),
      );
    },
    async changeAddress(sent, typed, code) {
      const newEmail = asciiAddress(typed);
      const headers = requestHeaders(sent);
      const found = await auth.api.getSession({ headers });
      if (!found) return undefined;
      const body = { newEmail, otp: code };
      const answer = await unlessRefused(
        auth.api.changeEmailEmailOTP({ body, headers, returnHeaders: true }),
      );
      if (!answer) return undefined;
      await endSessions(auth, found.user.id, found.session.token);
      return cookiesFrom(answer.headers);
    },
  };
}
