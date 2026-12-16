// Who may do what with an application (docs/04). What its status allows is the
// state machine's to say.
import { holdsRole, type Policy } from "../identity";
import { mayEditDetails, type Organisation } from "../organisation";

// Anyone who holds the Volunteer role, though they are a Host member too. Not to
// a placement of their own organisation: that is refused where the placement is known.
export const mayApply: Policy = (actor) => holdsRole(actor, "volunteer");

// A Host reads the applications to their placements, and decides on them while
// their organisation is active.
export const mayReadCandidates: Policy<Organisation> = mayEditDetails;
export const mayDecide: Policy<Organisation> = (actor, organisation) =>
  mayEditDetails(actor, organisation) && organisation.status === "active";

// Admin reads every application that has been sent, and writes notes on them.
export const mayReviewApplications: Policy = (actor) => holdsRole(actor, "admin");
