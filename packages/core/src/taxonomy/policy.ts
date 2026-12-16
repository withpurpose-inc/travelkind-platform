// Who may edit the lists of terms (docs/04).
import { holdsRole, type Policy } from "../identity";

export const mayManageTaxonomy: Policy = (actor) => holdsRole(actor, "admin");
