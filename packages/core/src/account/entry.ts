// Who may enter a role's area or their account page (docs/04), and what is
// answered to the rest.
import { holdsRole, type Actor, type Role } from "../identity";
import type { CurrentSession } from "./session";

export type Entry =
  | Readonly<{ to: "open"; actor: Actor }>
  | Readonly<{ to: "sign-in" | "second-step" }>
  // Someone without the role is told there is nothing there.
  | Readonly<{ to: "no-page" }>;

// A person's own account page is open to anyone signed in, whatever their roles.
export function entryToAccount(session: CurrentSession): Exclude<Entry, { to: "no-page" }> {
  if (session.status === "signed-out") return { to: "sign-in" };
  if (session.status === "second-step-setup") return { to: "second-step" };
  return { to: "open", actor: session.actor };
}

export function entryTo(role: Role, session: CurrentSession): Entry {
  const entry = entryToAccount(session);
  if (entry.to !== "open") return entry;
  return holdsRole(entry.actor, role) ? entry : { to: "no-page" };
}
