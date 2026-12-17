// Answers 404 for the address of a placement that is not published, before the
// page is made. The page says the same in words, but a page made for each
// request has begun to answer (200) by the time it finds there is none
// (docs/02 §3), and a taken-down placement must not read as a page that exists.
import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { routes } from "@/features/site/routes";
import { report } from "./error-reporting";
import { noPage } from "./no-page";
import { readPublished } from "./public-placement";

const PAGE_REQUESTS = ["GET", "HEAD"];
const PREFIX = `${routes.placements}/`;

// What may follow a placement's address: its own page, and those of applying.
const BENEATH = [routes.placement, routes.placementApply, routes.placementApplyReview].map(
  (route) => route.slice(routes.placement.length),
);

// The address a request names, if it is for one of a placement's pages.
function addressOf(pathname: string): string | undefined {
  const under = pathname.startsWith(PREFIX) ? pathname.slice(PREFIX.length) : "";
  const [named, ...rest] = under.split("/");
  const beneath = rest.map((part) => `/${part}`).join("");
  if (named === "" || !BENEATH.includes(beneath)) return undefined;
  try {
    return decodeURIComponent(named);
  } catch {
    // Not an address anything is published at.
    return "";
  }
}

export async function turnAwayUnpublished(request: NextRequest): Promise<NextResponse | undefined> {
  if (!PAGE_REQUESTS.includes(request.method)) return undefined;
  const address = addressOf(request.nextUrl.pathname);
  if (address === undefined) return undefined;
  try {
    if (address !== "" && (await readPublished(address))) return undefined;
  } catch (error) {
    // The page asks again, and shows that something failed.
    report(error as Error);
    return undefined;
  }
  const answer = noPage(request);
  // It may be published tomorrow, or have been this morning.
  answer.headers.set("Cache-Control", "private, no-store");
  return answer;
}
