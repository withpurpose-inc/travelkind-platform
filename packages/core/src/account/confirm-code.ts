// Signing in with the code that was sent, which also completes a registration
// (docs/02, ADR-03).
import {
  isRegistrationRole,
  SIGN_IN_CODE,
  typedAddress,
  type ProviderSubject,
  type RegistrationRole,
} from "../identity";
import { hasOpenInvitation, takeUpInvitation } from "../invitation";
import type { Cookie, SentCookies, TransactionContext } from "../ports";
import { accountUser } from "./account-user";
import type { AccountDependencies } from "./dependencies";
import { admitAttempt } from "./limits";

export type CodeConfirmation =
  | Readonly<{ outcome: "signed-in" | "second-step-needed"; cookies: ReadonlyArray<Cookie> }>
  // It never says why.
  | Readonly<{ outcome: "refused" }>
  | Readonly<{ outcome: "limited" }>;

export type CodeForm = Readonly<{
  email: string;
  code: string;
  // Chosen at registration, and carried to here by the form. None when signing
  // in.
  role?: string;
}>;

const REFUSED = { outcome: "refused" } as const;
const CODE = new RegExp(`^\\d{${SIGN_IN_CODE.digits}}$`);

type Person = Readonly<{
  account: ProviderSubject;
  email: string;
  role?: RegistrationRole;
}>;

// Saves what a right code shows: that the address is the person's, and, the
// first time, who they are and the role they chose. Says whether they have a
// user to sign in as.
async function admitPerson(
  dependencies: AccountDependencies,
  context: TransactionContext,
  { account, email, role }: Person,
): Promise<boolean> {
  const { users, audit, now } = dependencies;
  let found = await accountUser(dependencies, context, account, email);
  // Registering, or an invitation, is what makes a user of someone new.
  const invited =
    found.outcome === "nobody" && (await hasOpenInvitation(dependencies, context, email, now()));
  if (found.outcome === "nobody" && (role || invited)) {
    const added = await users.add(context, { email });
    if (added) {
      await audit.record(context, {
        actorRole: role ?? "admin",
        actorUserId: added.id,
        action: "user.created",
        entityType: "user",
        entityId: added.id,
      });
    }
    found = await accountUser(dependencies, context, account, email);
  }
  if (found.outcome !== "user") return false;
  const { user } = found;
  await users.markEmailVerified(context, user);
  // A chosen role is given only to someone who holds none: registering an
  // address that has one adds nothing.
  if (role && (await users.rolesOf(context, user.id)).length === 0) {
    await users.grantRole(context, user.id, role);
    await audit.record(context, {
      actorRole: role,
      actorUserId: user.id,
      action: "user.role_granted",
      entityType: "user",
      entityId: user.id,
      after: { role },
    });
  }
  // Whoever invited them gave them the Admin role to take up.
  await takeUpInvitation(dependencies, context, user, now());
  return true;
}

export function confirmCode(dependencies: AccountDependencies) {
  const { auth, transaction, users, limiter } = dependencies;

  // Someone with a role, or whom an Admin has invited.
  const mayBeSignedIn = (email: string) =>
    transaction.run(async (context) => {
      const user = await users.findByEmail(context, email);
      if (user && (await users.rolesOf(context, user.id)).length > 0) return true;
      return hasOpenInvitation(dependencies, context, email, dependencies.now());
    });

  return async (form: CodeForm, sent: SentCookies, client: string): Promise<CodeConfirmation> => {
    const email = typedAddress(form.email);
    // A code is often pasted with spaces around it or within it.
    const code = form.code.replace(/\s/g, "");
    const { role } = form;
    if (email === undefined || !CODE.test(code)) return REFUSED;
    if (role !== undefined && !isRegistrationRole(role)) return REFUSED;
    const attempt = { client, person: email };
    if (!(await admitAttempt(limiter, "codeCheck", attempt))) return { outcome: "limited" };
    // With no role chosen, only someone known in one, or invited, can sign in.
    if (role === undefined && !(await mayBeSignedIn(email))) return REFUSED;
    const signIn = await auth.signIn(email, code);
    if (signIn.outcome === "refused") return REFUSED;
    // The account is there, so this only answers with its ID.
    const account = { provider: auth.name, subject: await auth.addAccount(email) };
    const admitted = await transaction.run((context) =>
      admitPerson(dependencies, context, { account, email, role }),
    );
    if (!admitted) return REFUSED;
    // Whoever the browser was signed in as before is signed out. The new cookies
    // come after, so that they are the ones kept.
    const dropped = await auth.signOut(sent);
    return { outcome: signIn.outcome, cookies: [...dropped, ...signIn.cookies] };
  };
}
