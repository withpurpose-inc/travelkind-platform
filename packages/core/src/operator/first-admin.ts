// The first Admin, made by whoever runs the deployment. Admins are otherwise made
// by invitation, which needs one to send it (docs/04, docs/02 ADR-03).
import { typedAddress } from "../account";
import { SYSTEM_ACTOR, type AuditLog } from "../audit";
import type { Role, UserRepository } from "../identity";
import type { Transaction } from "../ports";

type Dependencies = Readonly<{
  transaction: Transaction;
  users: UserRepository;
  audit: AuditLog<Role>;
}>;

export type FirstAdmin =
  | Readonly<{ outcome: "invalid" }>
  // Admins invite one another from then on.
  | Readonly<{ outcome: "exists" }>
  // Whether the person was new to the app.
  | Readonly<{ outcome: "made"; isNew: boolean }>;

// Gives the Admin role to the person with this address, saving them if they are
// not saved yet, but only while nobody is an Admin. They sign in with a code as
// anyone does, then set up their second step.
export function makeFirstAdmin({ transaction, users, audit }: Dependencies) {
  return async (typed: string): Promise<FirstAdmin> => {
    const email = typedAddress(typed);
    if (!email) return { outcome: "invalid" };
    return transaction.run(async (context): Promise<FirstAdmin> => {
      if (await users.anyoneHolds(context, "admin")) return { outcome: "exists" };
      const found = await users.findByEmail(context, email);
      const user = found ?? (await users.add(context, { email }));
      // Saved by a registration in the same moment.
      if (!user) throw new Error("The person was saved by someone else just now: run it again");
      await users.grantRole(context, user.id, "admin");
      await audit.record(context, {
        actorRole: SYSTEM_ACTOR,
        action: "user.first_admin_made",
        entityType: "user",
        entityId: user.id,
        after: { role: "admin" },
      });
      return { outcome: "made", isNew: found === undefined };
    });
  };
}
