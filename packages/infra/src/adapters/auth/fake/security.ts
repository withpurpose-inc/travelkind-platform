// What a signed-in person does to keep their account safe, in memory.
import type { AuthProvider, SecondStepProof, SentCookies } from "@travelkind/core";
import { newBackupCodes } from "./backup-codes";
import { SESSION_COOKIE, type State } from "./state";

type Security = Pick<AuthProvider, "endOtherSessions" | "renewBackupCodes" | "removeSecondStep">;

export function fakeSecurity(state: State): Security {
  // The account, where its second step is proven once more.
  const proven = (sent: SentCookies, { kind, code }: SecondStepProof) => {
    const account = state.live(sent)?.account;
    const step = account?.secondStep;
    if (!account || !step?.confirmed) return undefined;
    const right = kind === "backup" ? step.backupCodes.delete(code) : code === step.secret;
    return right ? { account, step } : undefined;
  };

  return {
    async endOtherSessions(sent) {
      const account = state.live(sent)?.account;
      if (!account) return false;
      state.endAll(account, sent[SESSION_COOKIE]);
      return true;
    },
    async renewBackupCodes(sent, proof) {
      const found = proven(sent, proof);
      if (!found) return undefined;
      const backupCodes = newBackupCodes();
      found.account.secondStep = { ...found.step, backupCodes: new Set(backupCodes) };
      return backupCodes;
    },
    async removeSecondStep(sent, proof) {
      const found = proven(sent, proof);
      if (!found) return false;
      found.account.secondStep = undefined;
      state.endAll(found.account, sent[SESSION_COOKIE]);
      return true;
    },
  };
}
