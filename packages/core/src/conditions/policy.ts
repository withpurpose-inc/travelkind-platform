// Who may manage the conditions (docs/04).
import { holdsRole, type Policy } from "../identity";

export const mayManageConditions: Policy = (actor) => holdsRole(actor, "admin");
