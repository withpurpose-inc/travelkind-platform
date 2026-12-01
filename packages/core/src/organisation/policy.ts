// Who may do what with an organisation (docs/04).
import { holdsRole, type Policy } from "../identity";
import type { Organisation } from "./model";

// A Host member makes their organisation by saving its details for the first
// time.
export const mayCreateOrganisation: Policy = (actor) => holdsRole(actor, "host_member");

export const mayEditDetails: Policy<Organisation> = (actor, { memberIds }) =>
  actor !== undefined && holdsRole(actor, "host_member") && memberIds.includes(actor.userId);

// Admin reads every organisation, and changes none of its details.
export const mayReadOrganisation: Policy<Organisation> = (actor, organisation) =>
  holdsRole(actor, "admin") || mayEditDetails(actor, organisation);

export const maySign: Policy<Organisation> = (actor, organisation) =>
  mayEditDetails(actor, organisation) && organisation.status === "ready_to_sign";
