// Taking an invitation back, before it is taken up.
import type { Actor } from "../identity";
import type { InvitationDependencies } from "./dependencies";
import { mayInviteAdmins } from "./policy";
import { settleInvitation } from "./settle";

export type Withdrawn =
  | Readonly<{ outcome: "withdrawn" }>
  // Taken up, taken back or run out already, or never there.
  | Readonly<{ outcome: "not-pending" }>
  | Readonly<{ outcome: "denied" }>;

export function withdrawInvitation(dependencies: InvitationDependencies) {
  const { transaction, now } = dependencies;
  return async (actor: Actor | undefined, id: string): Promise<Withdrawn> => {
    if (!actor || !mayInviteAdmins(actor, undefined)) return { outcome: "denied" };
    const by = { actorRole: "admin", actorUserId: actor.userId } as const;
    const done = await transaction.run((context) =>
      settleInvitation(dependencies, context, { id, status: "withdrawn", at: now(), by }),
    );
    return { outcome: done ? "withdrawn" : "not-pending" };
  };
}
