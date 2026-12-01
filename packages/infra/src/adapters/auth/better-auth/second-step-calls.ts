// Setting up the second step and passing it, as core's AuthProvider asks.
import type { AuthProvider, SentCookies } from "@travelkind/core";
import { cookiesFrom, requestHeaders, taking } from "./cookies";
import type { BetterAuth } from "./instance";
import { unlessRefused } from "./refusal";

type SecondStep = Pick<AuthProvider, "startSecondStep" | "confirmSecondStep" | "passSecondStep">;

export function secondStepCalls(auth: BetterAuth): SecondStep {
  // A sign-in of an account that has not set the step up. The library would
  // take the calls below from others too.
  const notYetSetUp = async (sent: SentCookies) => {
    const headers = requestHeaders(sent);
    const found = await auth.api.getSession({ headers });
    return found && !found.user.twoFactorEnabled ? { headers, userId: found.user.id } : undefined;
  };

  // Ends each of the account's sign-ins but the one these cookies hold.
  const endOthers = async (userId: string, held: SentCookies) => {
    const current = await auth.api.getSession({ headers: requestHeaders(held) });
    const { internalAdapter } = await auth.$context;
    const others = (await internalAdapter.listSessions(userId)).filter(
      ({ token }) => token !== current?.session.token,
    );
    await Promise.all(others.map(({ token }) => internalAdapter.deleteSession(token)));
  };

  return {
    async startSecondStep(sent) {
      const signIn = await notYetSetUp(sent);
      if (!signIn) return undefined;
      const { headers } = signIn;
      const body = { method: "totp" as const };
      const setUp = await unlessRefused(auth.api.enableTwoFactor({ body, headers }));
      // The library's other method, a code by email, sends back neither.
      return setUp?.method === "totp"
        ? { setupUri: setUp.totpURI, backupCodes: setUp.backupCodes }
        : undefined;
    },
    async confirmSecondStep(sent, code) {
      const signIn = await notYetSetUp(sent);
      if (!signIn) return undefined;
      const { headers, userId } = signIn;
      const answer = await unlessRefused(
        auth.api.verifyTOTP({ body: { code }, headers, returnHeaders: true }),
      );
      if (!answer) return undefined;
      const cookies = cookiesFrom(answer.headers);
      await endOthers(userId, taking(sent, cookies));
      return cookies;
    },
    async passSecondStep(sent, { kind, code }) {
      const { authCookies } = await auth.$context;
      // Without the session cookie, so that only a waiting sign-in can pass.
      const headers = requestHeaders(sent, authCookies.sessionToken.name);
      const request = { body: { code }, headers, returnHeaders: true } as const;
      const answer = await unlessRefused(
        kind === "backup" ? auth.api.verifyBackupCode(request) : auth.api.verifyTOTP(request),
      );
      return answer && cookiesFrom(answer.headers);
    },
  };
}
