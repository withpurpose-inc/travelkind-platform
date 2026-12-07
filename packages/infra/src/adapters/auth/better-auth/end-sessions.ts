// Ending an account's sign-ins.
import type { BetterAuth } from "./instance";

// Each of them, but the one with this token.
export async function endSessions(auth: BetterAuth, userId: string, except?: string) {
  const { internalAdapter } = await auth.$context;
  const sessions = (await internalAdapter.listSessions(userId)).filter(
    ({ token }) => token !== except,
  );
  await Promise.all(sessions.map(({ token }) => internalAdapter.deleteSession(token)));
}
