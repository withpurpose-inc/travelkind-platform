// Who may do what with a placement (docs/04). What its status allows is the
// state machine's to say.
import { holdsRole, type Policy } from "../identity";
import { mayEditDetails, type Organisation } from "../organisation";

// A Host's rules take the organisation the placement belongs to.
export const mayReadOwnPlacements: Policy<Organisation> = mayEditDetails;

// Creating, editing and submitting: only an active organisation's Host.
export const mayDevelopPlacements: Policy<Organisation> = (actor, organisation) =>
  mayEditDetails(actor, organisation) && organisation.status === "active";

// Reading every placement, with its internal notes, and deciding on it. A Host
// never does, and an Admin never edits or submits.
export const mayReviewPlacements: Policy = (actor) => holdsRole(actor, "admin");
