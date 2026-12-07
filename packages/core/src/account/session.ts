// Who a request is from, read afresh each time, and signing out (docs/02,
// ADR-03).
import { signInSeconds, type Actor } from "../identity";
import { StaleWriteError, type Cookie, type ProviderSession, type SentCookies } from "../ports";
import { accountUser } from "./account-user";
import type { AccountDependencies } from "./dependencies";

export type CurrentSession =
  // The address and name are for showing the person which account they are in.
  // No rule reads them: those go by the actor.
  | Readonly<{ status: "signed-in"; actor: Actor; email: string; name?: string }>
  // An Admin who has no second step yet may only set it up, and so is given no
  // actor that anything else would accept.
  // `named` says whether their name is still to be asked for.
  | Readonly<{ status: "second-step-setup"; userId: string; named: boolean }>
  // With the cookies of a session just ended, to be dropped.
  | Readonly<{ status: "signed-out"; cookies: ReadonlyArray<Cookie> }>;

export function currentSession(dependencies: AccountDependencies) {
  const { auth, transaction, users, now } = dependencies;

  // The app's user for the session, with the roles held now.
  const userOf = ({ subject, email }: ProviderSession) =>
    transaction.run(async (context) => {
      const account = { provider: auth.name, subject };
      const found = await accountUser(dependencies, context, account, email);
      if (found.outcome !== "user") return undefined;
      // The session came of a code sent to the address.
      await users.markEmailVerified(context, found.user);
      const { id, email: address, name } = found.user;
      return { id, email: address, name, roles: await users.rolesOf(context, id) };
    });

  return async (sent: SentCookies): Promise<CurrentSession> => {
    const session = await auth.session(sent);
    if (!session) return { status: "signed-out", cookies: [] };
    const user = await userOf(session).catch((error: Error) => {
      // Two requests repaired the same user at once: the second look finds it so.
      if (error instanceof StaleWriteError) return userOf(session);
      throw error;
    });
    const end = async () => ({ status: "signed-out", cookies: await auth.signOut(sent) }) as const;
    if (!user) return end();
    if (user.roles.includes("admin")) {
      // Also a session opened before the role was given, which was allowed
      // longer.
      const age = now().getTime() - session.signedInAt.getTime();
      if (age >= signInSeconds(user.roles) * 1000) return end();
      if (!session.secondStepSetUp) {
        return { status: "second-step-setup", userId: user.id, named: user.name !== undefined };
      }
    }
    return {
      status: "signed-in",
      actor: { userId: user.id, roles: user.roles, emailVerified: true },
      email: user.email,
      name: user.name,
    };
  };
}

// Ends the browser's session, and answers with the cookies to drop.
export const signOut =
  ({ auth }: Pick<AccountDependencies, "auth">) =>
  (sent: SentCookies) =>
    auth.signOut(sent);
