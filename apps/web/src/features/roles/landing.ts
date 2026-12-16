// Where to go once signed in: the page asked for, where it is this app's own and
// either their account page, a published placement or in an area the person
// holds, and otherwise the start of their first area.
import { byRank, type Role } from "@travelkind/core";
import { routes } from "@/features/site/routes";
import { AREAS } from "./areas";

// Stands for the app's own address while a path is read as a browser reads it:
// anything that would lead elsewhere shows by leaving it.
const HERE = "http://app.invalid";

// Whether a path of this app is in the role's area.
export function inArea(pathname: string, role: Role): boolean {
  const { home } = AREAS[role];
  return pathname === home || pathname.startsWith(`${home}/`);
}

export function returnPath(
  asked: string | undefined,
  roles: ReadonlyArray<Role>,
): string | undefined {
  if (!asked?.startsWith("/")) return undefined;
  if (!URL.canParse(asked, HERE)) return undefined;
  const { origin, pathname, search } = new URL(asked, HERE);
  const theirs =
    pathname === routes.account ||
    // Where someone who was asked to sign in to save it was.
    pathname.startsWith(`${routes.placements}/`) ||
    roles.some((role) => inArea(pathname, role));
  return origin === HERE && theirs ? `${pathname}${search}` : undefined;
}

export function landingPath(roles: ReadonlyArray<Role>, asked?: string): string {
  const [first] = byRank(roles);
  return returnPath(asked, roles) ?? (first ? AREAS[first].home : routes.signIn);
}

// A page that signs someone in, to come back from to the page given.
export const withNext = (route: string, next?: string) =>
  next === undefined ? route : `${route}?${new URLSearchParams({ next }).toString()}`;

// Where someone sent away from the page at `path` goes.
export const sentTo = (to: "sign-in" | "second-step", path: string) =>
  to === "sign-in" ? withNext(routes.signIn, path) : routes.secondStep;
