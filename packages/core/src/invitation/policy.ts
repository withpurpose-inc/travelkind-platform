// Who may invite Admins (docs/04). Only an Admin who has passed the second step
// is an actor at all (account/session.ts).
import { holdsRole, type Policy } from "../identity";

export const mayInviteAdmins: Policy = (actor) => holdsRole(actor, "admin");
