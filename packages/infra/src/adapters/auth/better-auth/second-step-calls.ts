// Setting up the second step and passing it, as core's AuthProvider asks.
import { asciiAddress, type AuthProvider, type SentCookies } from "@travelkind/core";
import { cookiesFrom, requestHeaders, taking } from "./cookies";
import type { BetterAuth } from "./instance";
import { unlessRefused } from "./refusal";
import { tableName } from "./tables";

type SecondStep = Pick<
  AuthProvider,
  "startSecondStep" | "confirmSecondStep" | "passSecondStep" | "resetSecondStep"
>;

export function secondStepCalls(auth: BetterAuth): SecondStep {
  // A sign-in of an account that has not set the step up. The library would
  // take the calls below from others too.
  const notYetSetUp = async (sent: SentCookies) => {
    const headers = requestHeaders(sent);
    const found = await auth.api.getSession({ headers });
    return found && !found.user.twoFactorEnabled ? { headers, userId: found.user.id } : undefined;
  };

  // Ends each of the account's sign-ins, but the one with this token.
  const endSessions = async (userId: string, except?: string) => {
    const { internalAdapter } = await auth.$context;
    const sessions = (await internalAdapter.listSessions(userId)).filter(
      ({ token }) => token !== except,
    );
    await Promise.all(sessions.map(({ token }) => internalAdapter.deleteSession(token)));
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
      const current = await auth.api.getSession({ headers: requestHeaders(taking(sent, cookies)) });
      await endSessions(userId, current?.session.token);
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
    async resetSecondStep(typed) {
      const { internalAdapter, adapter } = await auth.$context;
      // The plugin's own column is not in the library's type of a user.
      const found = await adapter.findOne<{ id: string; twoFactorEnabled?: boolean | null }>({
        model: "user",
        where: [{ field: "email", value: asciiAddress(typed) }],
      });
      if (!found?.twoFactorEnabled) return false;
      // The sign-ins first: if the rest fails, the account is no less guarded,
      // and the command can be run again.
      await endSessions(found.id);
      const where = [{ field: "userId", value: found.id }];
      await adapter.delete({ model: tableName("twoFactor"), where });
      await internalAdapter.updateUser(found.id, { twoFactorEnabled: false });
      return true;
    },
  };
}
