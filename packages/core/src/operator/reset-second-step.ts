// Taking an Admin's second step away, for whoever runs the deployment, when the
// Admin has lost the device and the backup codes (docs/02, ADR-03).
import { typedAddress } from "../account";
import { SYSTEM_ACTOR, type AuditLog } from "../audit";
import type { Role, UserRepository } from "../identity";
import type { AuthProvider, Transaction } from "../ports";

type Dependencies = Readonly<{
  auth: Pick<AuthProvider, "resetSecondStep">;
  transaction: Transaction;
  users: UserRepository;
  audit: AuditLog<Role>;
}>;

export type SecondStepReset =
  | Readonly<{ outcome: "invalid" }>
  // The app holds nobody at the address.
  | Readonly<{ outcome: "unknown" }>
  // They have no second step set up, so there is nothing to take away.
  | Readonly<{ outcome: "none" }>
  | Readonly<{ outcome: "reset" }>;

// Ends all of the person's sign-ins and takes the second step away: they sign in
// with a code and set up a new one, as a new Admin does.
export function resetSecondStep({ auth, transaction, users, audit }: Dependencies) {
  return async (typed: string): Promise<SecondStepReset> => {
    const email = typedAddress(typed);
    if (!email) return { outcome: "invalid" };
    const user = await transaction.run((context) => users.findByEmail(context, email));
    if (!user) return { outcome: "unknown" };
    if (!(await auth.resetSecondStep(email))) return { outcome: "none" };
    try {
      await transaction.run((context) =>
        audit.record(context, {
          actorRole: SYSTEM_ACTOR,
          action: "user.second_step_reset",
          entityType: "user",
          entityId: user.id,
        }),
      );
    } catch (error) {
      // Running it again would find nothing to reset, and so never record it.
      throw new Error("The second step was reset, but the record of it could not be saved", {
        cause: error,
      });
    }
    return { outcome: "reset" };
  };
}
