// Who may set the fee (docs/04).
import { holdsRole, type Policy } from "../identity";

export const mayManageFees: Policy = (actor) => holdsRole(actor, "admin");
