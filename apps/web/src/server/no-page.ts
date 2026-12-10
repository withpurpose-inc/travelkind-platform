// The answer for an address with no page: Next.js's own page for it, which
// answers 404 and is drawn between the header and footer.
import "server-only";
import { NextResponse, type NextRequest } from "next/server";

const NO_PAGE = "/_not-found";

export const noPage = (request: NextRequest) => NextResponse.rewrite(new URL(NO_PAGE, request.url));
