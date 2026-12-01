// The roles the app holds for a sign-in provider's account: none until the
// account is linked to a user.
import type { Transaction } from "../ports";
import type { ProviderSubject } from "./model";
import type { AuthIdentityRepository, UserRepository } from "./repository";
import type { Role } from "./roles";

type Dependencies = Readonly<{
  transaction: Transaction;
  identities: Pick<AuthIdentityRepository, "userIdOf">;
  users: Pick<UserRepository, "rolesOf">;
}>;

export const rolesOfAccount =
  ({ transaction, identities, users }: Dependencies) =>
  (account: ProviderSubject): Promise<ReadonlyArray<Role>> =>
    transaction.run(async (context) => {
      const userId = await identities.userIdOf(context, account);
      return userId ? users.rolesOf(context, userId) : [];
    });
