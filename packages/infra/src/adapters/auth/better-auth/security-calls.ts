// What a signed-in person does to keep their account safe, as core's
// AuthProvider asks.
import type { AuthProvider, SecondStepProof, SentCookies } from "@travelkind/core";
import { requestHeaders } from "./cookies";
import { endSessions } from "./end-sessions";
import type { BetterAuth } from "./instance";
import { unlessRefused } from "./refusal";
import { takeAway } from "./take-away";

type Security = Pick<AuthProvider, "endOtherSessions" | "renewBackupCodes" | "removeSecondStep">;

export function securityCalls(auth: BetterAuth): Security {
  const signedIn = async (sent: SentCookies) => {
    const headers = requestHeaders(sent);
    const found = await auth.api.getSession({ headers });
    return found ? { ...found, headers } : undefined;
  };

  // The sign-in, where its second step is proven once more.
  const proven = async (sent: SentCookies, { kind, code }: SecondStepProof) => {
    const signIn = await signedIn(sent);
    if (!signIn?.user.twoFactorEnabled) return undefined;
    const { headers } = signIn;
    const answer = await unlessRefused<object>(
      kind === "backup"
        ? // The sign-in there is stays: no other is opened.
          auth.api.verifyBackupCode({ body: { code, disableSession: true }, headers })
        : auth.api.verifyTOTP({ body: { code }, headers }),
    );
    return answer && signIn;
  };

  return {
    async endOtherSessions(sent) {
      const signIn = await signedIn(sent);
      if (!signIn) return false;
      await endSessions(auth, signIn.user.id, signIn.session.token);
      return true;
    },
    async renewBackupCodes(sent, proof) {
      const signIn = await proven(sent, proof);
      if (!signIn) return undefined;
      const body = {};
      const made = await auth.api.generateBackupCodes({ body, headers: signIn.headers });
      return made.backupCodes;
    },
    async removeSecondStep(sent, proof) {
      const signIn = await proven(sent, proof);
      if (!signIn) return false;
      // The sign-ins first: if the rest fails, the account is no less guarded.
      await endSessions(auth, signIn.user.id, signIn.session.token);
      await takeAway(auth, signIn.user.id);
      return true;
    },
  };
}
