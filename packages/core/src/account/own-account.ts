// What a signed-in person is told of their own account, and may change there.
// Each takes the actor and no ID, so that nobody can ask about another.
import { byRank, typedName, type Actor, type User } from "../identity";
import { StaleWriteError, type TransactionContext } from "../ports";
import type { AccountDependencies } from "./dependencies";
import { nameChanged } from "./name-changed";

export type OwnAccount = Readonly<{
  email: string;
  name?: string;
  joinedAt: Date;
  // To be sent back with a change, which is refused if the account moved on.
  version: number;
}>;

export type NameChange =
  // "stale": changed since the version given. "denied": someone with no role has
  // nothing to be recorded as.
  Readonly<{ outcome: "saved" | "invalid" | "stale" | "denied" }>;

type Users = Pick<AccountDependencies, "users">;

async function userOf({ users }: Users, context: TransactionContext, actor: Actor): Promise<User> {
  const user = await users.find(context, actor.userId);
  // A session is only ever of a saved user, and users are not removed.
  if (!user) throw new Error("the signed-in user was not found");
  return user;
}

export const ownAccount =
  (dependencies: Pick<AccountDependencies, "transaction" | "users">) =>
  (actor: Actor): Promise<OwnAccount> =>
    dependencies.transaction.run(async (context) => {
      const { email, name, createdAt, version } = await userOf(dependencies, context, actor);
      return { email, name, joinedAt: createdAt, version };
    });

// A blank name removes the one there was.
export function saveName(
  dependencies: Pick<AccountDependencies, "transaction" | "users" | "audit">,
) {
  const { transaction, users, audit } = dependencies;
  return async (actor: Actor, given: string, readVersion: number): Promise<NameChange> => {
    const [actorRole] = byRank(actor.roles);
    if (!actorRole) return { outcome: "denied" };
    const typed = typedName(given);
    if (!typed.ok) return { outcome: "invalid" };
    try {
      return await transaction.run(async (context): Promise<NameChange> => {
        const user = await userOf(dependencies, context, actor);
        // Saving what is there changes nothing, whatever was read.
        if (user.name === typed.name) return { outcome: "saved" };
        if (user.version !== readVersion) return { outcome: "stale" };
        await users.setName(context, user, typed.name);
        await audit.record(context, nameChanged({ actorRole, actorUserId: user.id }, user.id));
        return { outcome: "saved" };
      });
    } catch (error) {
      if (error instanceof StaleWriteError) return { outcome: "stale" };
      throw error;
    }
  };
}
