// Who may change the wording of the forms (docs/04).
import { holdsRole, type Policy } from "../identity";

export const mayChangeWording: Policy = (actor) => holdsRole(actor, "admin");
