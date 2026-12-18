// What a page's header may know of the one looking, sent to their own browser:
// who is signed in, and which areas they hold. Nothing else of the session.
import type { CurrentSession, Role } from "@travelkind/core";

// Where the browser asks (app/api/session). Not a page, so not among the routes.
export const SESSION_ROUTE = "/api/session";

export type Who =
  | Readonly<{ status: "signed-out" }>
  // Signed in, but not yet allowed in: setting up the second step.
  | Readonly<{ status: "setting-up" }>
  | Readonly<{ status: "signed-in"; email: string; name?: string; roles: ReadonlyArray<Role> }>;

export function whoIs(visitor: CurrentSession): Who {
  if (visitor.status === "signed-in") {
    const { email, name, actor } = visitor;
    return { status: "signed-in", email, name, roles: actor.roles };
  }
  return { status: visitor.status === "signed-out" ? "signed-out" : "setting-up" };
}

export const SIGNED_OUT: Who = { status: "signed-out" };
