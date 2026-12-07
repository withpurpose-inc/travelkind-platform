// Answers for a role's area, or the account page, before any of the page is made
// (docs/04): someone not signed in is sent to sign in, and someone without the
// role is told there is no such page. A page can't do either as well: its
// redirect needs scripts and is repeated by Next.js after they have signed in,
// and its "not found" is blank without scripts. The pages check for themselves
// all the same (guard.ts): this lets nobody in.
//
// It also sends someone who is signed in past the pages that sign in, to their
// own area: from here that needs no scripts either.
import "server-only";
import { entryTo, entryToAccount, ROLES, type CurrentSession, type Entry } from "@travelkind/core";
import { NextResponse, type NextRequest } from "next/server";
import { inArea, landingPath, sentTo } from "@/features/roles/landing";
import { routes } from "@/features/site/routes";
import { report } from "./error-reporting";
import { getServices } from "./services";
import { byName, putCookies } from "./session-cookies";

const PAGE_REQUESTS = ["GET", "HEAD"];
// Next.js's own address for the page shown where there is none.
const NO_PAGE = "/_not-found";
// The pages that sign someone in.
const ENTRY_PAGES: ReadonlyArray<string> = [routes.signIn, routes.signUp];

const redirect = (request: NextRequest, to: string) =>
  NextResponse.redirect(new URL(to, request.url));

// How the page at the address is entered, where it is one that is held.
function heldBy(pathname: string): ((visitor: CurrentSession) => Entry) | undefined {
  if (pathname === routes.account) return entryToAccount;
  const role = ROLES.find((one) => inArea(pathname, one));
  return role && ((visitor) => entryTo(role, visitor));
}

function heldAnswer(request: NextRequest, { to }: Entry) {
  const { pathname, search } = request.nextUrl;
  if (to === "open") return undefined;
  // The page for no page answers 404 itself.
  return to === "no-page"
    ? NextResponse.rewrite(new URL(NO_PAGE, request.url))
    : redirect(request, sentTo(to, `${pathname}${search}`));
}

// Without a role there is no area to go to: the page itself says what there is.
function entryAnswer(request: NextRequest, visitor: CurrentSession) {
  if (visitor.status !== "signed-in" || visitor.actor.roles.length === 0) return undefined;
  const asked = request.nextUrl.searchParams.get("next") ?? undefined;
  return redirect(request, landingPath(visitor.actor.roles, asked));
}

// The answer to give instead of the page, if there is one.
export async function turnAway(request: NextRequest): Promise<NextResponse | undefined> {
  const { pathname } = request.nextUrl;
  // Only a request for a page: a form's action answers for itself.
  if (!PAGE_REQUESTS.includes(request.method)) return undefined;
  const entry = heldBy(pathname);
  if (!entry && !ENTRY_PAGES.includes(pathname)) return undefined;
  try {
    const visitor = await getServices().account.currentSession(byName(request.cookies));
    const answer = entry ? heldAnswer(request, entry(visitor)) : entryAnswer(request, visitor);
    if (!answer) return undefined;
    // For this visitor alone: another may be let in at the same address.
    answer.headers.set("Cache-Control", "private, no-store");
    // Those of a session just ended.
    if (visitor.status === "signed-out") putCookies(answer.cookies, visitor.cookies);
    return answer;
  } catch (error) {
    // The page asks again, and shows that something failed.
    report(error as Error);
    return undefined;
  }
}
