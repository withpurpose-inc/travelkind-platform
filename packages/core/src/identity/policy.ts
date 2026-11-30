// Who may do what (docs/04, 02 ADR-07). Each feature keeps its rules in its own
// policy.ts, one function for each thing that can be done.
import type { Actor } from "./model";
import type { Role } from "./roles";

// Whether the actor may do one thing, to one record where that matters.
export type Policy<Resource = void> = (actor: Actor | undefined, resource: Resource) => boolean;

// What every rule about a role starts from: someone signed in, who has shown
// that their address is theirs and holds the role.
export const holdsRole = (actor: Actor | undefined, role: Role) =>
  actor?.emailVerified === true && actor.roles.includes(role);
