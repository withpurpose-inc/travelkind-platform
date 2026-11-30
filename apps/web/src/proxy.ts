// Next.js runs this for each request, files included, before it is answered. Its
// own redirects that tidy an address are answered before this runs.
import { NextResponse } from "next/server";
import { isForeignWrite } from "@/server/request-origin";
import { securityHeaders } from "@/server/security-headers";

export function proxy(request: Request): Response {
  const answer = isForeignWrite(request)
    ? new NextResponse(null, { status: 403 })
    : NextResponse.next();
  for (const [name, value] of securityHeaders()) answer.headers.set(name, value);
  return answer;
}
