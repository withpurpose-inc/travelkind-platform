// Moving an account to another email address (docs/02, ADR-03). A code sent to
// the new address shows it is theirs, and the old one is told. Asking for a code
// answers the same whether or not anyone else has the address.
import {
  byRank,
  RECENT_SIGN_IN_SECONDS,
  SIGN_IN_CODE,
  typedAddress,
  typedCode,
  type Role,
} from "../identity";
import { purposeFor, queueNotification, queueSignInMessage } from "../notification";
import { StaleWriteError, type Cookie, type SentCookies } from "../ports";
import type { AccountDependencies } from "./dependencies";
import { admitAttempt } from "./limits";
import { currentSession } from "./session";

// Why someone may not do this now: "sign-in-again" for a sign-in too old to be
// trusted with it.
type Barred = "denied" | "sign-in-again";

export type NewAddressRequest = Readonly<{
  // "sent": on its way, if the address can be moved to. "same": it is theirs.
  outcome: "sent" | "invalid" | "same" | "limited" | Barred;
}>;

export type AddressChange =
  | Readonly<{ outcome: "changed"; cookies: ReadonlyArray<Cookie> }>
  // It never says why.
  | Readonly<{ outcome: "refused" | "limited" | Barred }>;

type Mover = Readonly<{ userId: string; email: string; role: Role }>;

async function moverOf(
  dependencies: AccountDependencies,
  sent: SentCookies,
): Promise<Mover | Barred> {
  const { auth, now } = dependencies;
  const current = await currentSession(dependencies)(sent);
  if (current.status !== "signed-in") return "denied";
  const [role] = byRank(current.actor.roles);
  if (!role) return "denied";
  const session = await auth.session(sent);
  const age = session && now().getTime() - session.signedInAt.getTime();
  if (age === undefined || age > RECENT_SIGN_IN_SECONDS * 1000) return "sign-in-again";
  return { userId: current.actor.userId, email: current.email, role };
}

export function askForNewAddressCode(dependencies: AccountDependencies) {
  const { auth, transaction, users, limiter, notifications, jobs, onMessageQueued, now } =
    dependencies;
  return async (sent: SentCookies, typed: string, client: string): Promise<NewAddressRequest> => {
    const mover = await moverOf(dependencies, sent);
    if (typeof mover === "string") return { outcome: mover };
    const email = typedAddress(typed);
    if (email === undefined) return { outcome: "invalid" };
    if (email === mover.email) return { outcome: "same" };
    const attempt = { client, person: email };
    if (!(await admitAttempt(limiter, "codeRequest", attempt))) return { outcome: "limited" };
    const taken = await transaction.run((context) => users.findByEmail(context, email));
    const code = taken ? undefined : await auth.newAddressCode(sent, email);
    if (code !== undefined) {
      const validUntil = new Date(now().getTime() + SIGN_IN_CODE.validSeconds * 1000);
      await transaction.run((context) =>
        queueSignInMessage({ notifications, jobs }, context, {
          event: "account.new_email_code",
          role: mover.role,
          recipientEmail: email,
          recipientUserId: mover.userId,
          secret: { code },
          validUntil,
        }),
      );
      onMessageQueued();
    }
    return { outcome: "sent" };
  };
}

// Undoes what was saved before the provider turned the code down.
class Refused extends Error {}

export function confirmNewAddress(dependencies: AccountDependencies) {
  const { auth, transaction, users, limiter, notifications, jobs, audit, onMessageQueued } =
    dependencies;
  return async (
    sent: SentCookies,
    form: Readonly<{ email: string; code: string }>,
    client: string,
  ): Promise<AddressChange> => {
    const mover = await moverOf(dependencies, sent);
    if (typeof mover === "string") return { outcome: mover };
    const email = typedAddress(form.email);
    const code = typedCode(form.code);
    if (email === undefined || code === undefined) return { outcome: "refused" };
    const attempt = { client, person: email };
    if (!(await admitAttempt(limiter, "codeCheck", attempt))) return { outcome: "limited" };
    const { userId, role } = mover;
    const change = async (): Promise<ReadonlyArray<Cookie>> =>
      transaction.run(async (context) => {
        const user = await users.find(context, userId);
        if (!user || (await users.findByEmail(context, email))) throw new Refused();
        // Saved before the provider is asked, so that only the saving of it
        // all is left to fail once the provider has moved the account.
        await users.setEmail(context, user, email);
        const cookies = await auth.changeAddress(sent, email, code);
        if (!cookies) throw new Refused();
        await audit.record(context, {
          actorRole: role,
          actorUserId: userId,
          action: "user.email_changed",
          entityType: "user",
          entityId: userId,
        });
        const event = "account.email_changed";
        await queueNotification({ notifications, jobs }, context, {
          eventType: event,
          templateKey: event,
          role,
          purpose: purposeFor(event, role),
          recipientEmail: mover.email,
          recipientUserId: userId,
          data: {},
        });
        return cookies;
      });
    try {
      const cookies = await change();
      onMessageQueued();
      return { outcome: "changed", cookies };
    } catch (error) {
      if (error instanceof Refused || error instanceof StaleWriteError) {
        return { outcome: "refused" };
      }
      throw error;
    }
  };
}
