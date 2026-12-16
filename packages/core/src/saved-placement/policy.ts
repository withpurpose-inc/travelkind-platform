// Who may bookmark placements (docs/04): anyone who holds the Volunteer role,
// and only ever their own.
import { holdsRole, type Policy } from "../identity";

export const maySavePlacements: Policy = (actor) => holdsRole(actor, "volunteer");
