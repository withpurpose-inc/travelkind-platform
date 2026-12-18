// Who is signed in, for the header of pages that are the same for everyone and so
// can't say. The answer is for the one who asked alone (docs/02, ADR-01).
import { whoIs } from "@/features/roles/who";
import { currentVisitor } from "@/server/visitor";

export async function GET(): Promise<Response> {
  return Response.json(whoIs(await currentVisitor()), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
