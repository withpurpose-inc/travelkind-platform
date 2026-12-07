// What a signed-in person is told of their own account. It takes the actor and
// no ID, so that nobody can ask about another.
import type { Actor } from "../identity";
import type { AccountDependencies } from "./dependencies";

export type OwnAccount = Readonly<{ email: string; joinedAt: Date }>;

export const ownAccount =
  ({ transaction, users }: Pick<AccountDependencies, "transaction" | "users">) =>
  (actor: Actor): Promise<OwnAccount> =>
    transaction.run(async (context) => {
      const user = await users.find(context, actor.userId);
      // A session is only ever of a saved user, and users are not removed.
      if (!user) throw new Error("the signed-in user was not found");
      return { email: user.email, joinedAt: user.createdAt };
    });
