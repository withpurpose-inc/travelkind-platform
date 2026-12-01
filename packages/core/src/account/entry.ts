// Who may enter a role's area (docs/04), and what is answered to the rest.
import { holdsRole, type Actor, type Role } from "../identity";
import type { CurrentSession } from "./session";

export type Entry =
  | Readonly<{ to: "open"; actor: Actor }>
  // "no-page": someone without the role is told there is nothing there.
  | Readonly<{ to: "sign-in" | "second-step" | "no-page" }>;

export function entryTo(role: Role, session: CurrentSession): Entry {
  if (session.status === "signed-out") return { to: "sign-in" };
  if (session.status === "second-step-setup") return { to: "second-step" };
  const { actor } = session;
  return holdsRole(actor, role) ? { to: "open", actor } : { to: "no-page" };
}
