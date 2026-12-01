// Which of the app's users a provider's account is, for someone who has shown
// that an address is theirs (docs/02, ADR-03).
import type { ProviderSubject, User } from "../identity";
import type { TransactionContext } from "../ports";
import type { AccountDependencies } from "./dependencies";

export type AccountUser =
  | Readonly<{ outcome: "user"; user: User }>
  // The app has nobody for it yet.
  | Readonly<{ outcome: "nobody" }>
  // The account is linked to a user who no longer has this address, so the
  // address gives no way to them.
  | Readonly<{ outcome: "elsewhere" }>;

// Finds the account's user, linking the one with this address where the account
// has none: a link missing after a failure is repaired this way.
export async function accountUser(
  { users, identities }: Pick<AccountDependencies, "users" | "identities">,
  context: TransactionContext,
  account: ProviderSubject,
  email: string,
): Promise<AccountUser> {
  const linkedId = await identities.userIdOf(context, account);
  const user = linkedId
    ? await users.find(context, linkedId)
    : await users.findByEmail(context, email);
  if (!user) return { outcome: "nobody" };
  if (user.email !== email) return { outcome: "elsewhere" };
  // A link made meanwhile for this account was found by the same address.
  if (!linkedId) await identities.link(context, { ...account, userId: user.id });
  return { outcome: "user", user };
}
