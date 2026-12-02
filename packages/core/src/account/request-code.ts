// Asking for a code, to register or to sign in (docs/02, ADR-03). The answer is
// the same whether or not the address has an account.
import { isRegistrationRole, SIGN_IN_CODE, typedAddress, type Role } from "../identity";
import { hasOpenInvitation } from "../invitation";
import { queueSignInMessage } from "../notification";
import type { AccountDependencies } from "./dependencies";
import { admitAttempt } from "./limits";

export type CodeRequest =
  // On its way, if there is anyone to send one to.
  | Readonly<{ outcome: "sent" }>
  | Readonly<{ outcome: "invalid"; field: "email" | "role" }>
  | Readonly<{ outcome: "limited" }>;

const SENT = { outcome: "sent" } as const;

type Recipient = Readonly<{ email: string; role: Role; userId?: string }>;

// Makes a new code for the address's account and queues the message with it.
async function sendCode(dependencies: AccountDependencies, to: Recipient): Promise<void> {
  const { auth, transaction, notifications, jobs, onMessageQueued, now } = dependencies;
  const code = await auth.newCode(to.email);
  if (code === undefined) return;
  const validUntil = new Date(now().getTime() + SIGN_IN_CODE.validSeconds * 1000);
  await transaction.run((context) =>
    queueSignInMessage({ notifications, jobs }, context, {
      event: "account.code_requested",
      role: to.role,
      recipientEmail: to.email,
      recipientUserId: to.userId,
      secret: { code },
      validUntil,
    }),
  );
  onMessageQueued();
}

// Makes the address's account where there is none, and sends it a code. The role
// is not saved: it comes back with the code (confirmCode).
export function register(dependencies: AccountDependencies) {
  const { auth, transaction, users, limiter } = dependencies;
  return async (
    form: Readonly<{ email: string; role: string }>,
    client: string,
  ): Promise<CodeRequest> => {
    const email = typedAddress(form.email);
    if (email === undefined) return { outcome: "invalid", field: "email" };
    const { role } = form;
    if (!isRegistrationRole(role)) return { outcome: "invalid", field: "role" };
    const attempt = { client, person: email };
    if (!(await admitAttempt(limiter, "codeRequest", attempt))) return { outcome: "limited" };
    const user = await transaction.run((context) => users.findByEmail(context, email));
    await auth.addAccount(email);
    await sendCode(dependencies, { email, role, userId: user?.id });
    return SENT;
  };
}

// Sends a code to sign in with to someone the app knows in some role, or whom an
// Admin has invited. Nothing is made or sent for anyone else: registering is how
// they begin.
export function askForCode(dependencies: AccountDependencies) {
  const { auth, transaction, users, invitations, limiter, now } = dependencies;
  return async (typed: string, client: string): Promise<CodeRequest> => {
    const email = typedAddress(typed);
    if (email === undefined) return { outcome: "invalid", field: "email" };
    const attempt = { client, person: email };
    if (!(await admitAttempt(limiter, "codeRequest", attempt))) return { outcome: "limited" };
    const known = await transaction.run(async (context) => {
      const user = await users.findByEmail(context, email);
      const [role] = user ? await users.rolesOf(context, user.id) : [];
      if (user && role) return { email, role, userId: user.id };
      // Someone invited has the Admin role to take up, whoever they are now.
      const invited = await hasOpenInvitation({ invitations }, context, email, now());
      return invited ? { email, role: "admin" as const, userId: user?.id } : undefined;
    });
    if (known) {
      // A person saved by an invitation, or known to an earlier provider, has no
      // account with this one yet.
      await auth.addAccount(email);
      await sendCode(dependencies, known);
    }
    return SENT;
  };
}
