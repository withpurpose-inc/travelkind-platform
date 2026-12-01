// Answers for a role's area before any of its page is made (docs/04): someone not
// signed in is sent to sign in, and someone without the role is told there is no
// such page. A page can't do either as well: its redirect needs scripts and is
// repeated by Next.js after they have signed in, and its "not found" is blank
// without scripts. The pages check for themselves all the same (guard.ts): this
// lets nobody in.
import "server-only";
import { entryTo, ROLES } from "@travelkind/core";
import { NextResponse, type NextRequest } from "next/server";
import { inArea, sentTo } from "@/features/roles/landing";
import { report } from "./error-reporting";
import { getServices } from "./services";
import { byName, putCookies } from "./session-cookies";

const PAGE_REQUESTS = ["GET", "HEAD"];
// Next.js's own address for the page shown where there is none.
const NO_PAGE = "/_not-found";

// The answer to give instead of the page, if there is one.
export async function turnAway(request: NextRequest): Promise<NextResponse | undefined> {
  const { pathname, search } = request.nextUrl;
  // Only a request for a page: a form's action answers for itself.
  if (!PAGE_REQUESTS.includes(request.method)) return undefined;
  const role = ROLES.find((one) => inArea(pathname, one));
  if (!role) return undefined;
  try {
    const visitor = await getServices().account.currentSession(byName(request.cookies));
    const { to } = entryTo(role, visitor);
    if (to === "open") return undefined;
    // The page for no page answers 404 itself.
    const answer =
      to === "no-page"
        ? NextResponse.rewrite(new URL(NO_PAGE, request.url))
        : NextResponse.redirect(new URL(sentTo(to, `${pathname}${search}`), request.url));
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
