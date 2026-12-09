// Who may see a page of a role's area (docs/04). Every such page asks: a check
// in a layout would not hold the page back, whose content is sent all the same.
import "server-only";
import { entryTo, entryToAccount, type Actor, type Role } from "@travelkind/core";
import { notFound, redirect } from "next/navigation";
import { sentTo } from "@/features/roles/landing";
import { currentVisitor } from "./visitor";

// Whether the one asking has the role: for what a page says of itself, such as
// its title, which is sent along with a refusal. Refusing there would leave the
// refusal unreadable without scripts.
export const hasRole = async (role: Role): Promise<boolean> =>
  (await actorWith(role)) !== undefined;

// The one asking, if they have the role: for what a page may say, such as a
// count, without sending anyone away.
export async function actorWith(role: Role): Promise<Actor | undefined> {
  const entry = entryTo(role, await currentVisitor());
  return entry.to === "open" ? entry.actor : undefined;
}

// `path` is the page's own address, to come back to after signing in. Someone
// without the role is told there is no such page.
export async function requireRole(role: Role, path: string): Promise<Actor> {
  const entry = entryTo(role, await currentVisitor());
  if (entry.to === "open") return entry.actor;
  if (entry.to === "no-page") notFound();
  redirect(sentTo(entry.to, path));
}

// For a page that is anyone's who is signed in: their own account.
export async function requireSignedIn(path: string): Promise<Actor> {
  const entry = entryToAccount(await currentVisitor());
  if (entry.to === "open") return entry.actor;
  redirect(sentTo(entry.to, path));
}
