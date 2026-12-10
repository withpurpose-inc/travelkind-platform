// Next.js runs this for each request, files included, before it is answered. Its
// own redirects that tidy an address are answered before this runs.
import { NextResponse, type NextRequest } from "next/server";
import { turnAway } from "@/server/area-gate";
import { turnAwayUnpublished } from "@/server/placement-gate";
import { isForeignWrite } from "@/server/request-origin";
import { securityHeaders } from "@/server/security-headers";

export async function proxy(request: NextRequest): Promise<Response> {
  const answer = isForeignWrite(request)
    ? new NextResponse(null, { status: 403 })
    : ((await turnAway(request)) ?? (await turnAwayUnpublished(request)) ?? NextResponse.next());
  for (const [name, value] of securityHeaders()) answer.headers.set(name, value);
  return answer;
}
