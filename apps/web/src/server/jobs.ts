// Running jobs from the web app in `trigger` job mode (docs/02, ADR-08).
import "server-only";
import type { TriggerOutcome } from "@travelkind/infra";
import { report } from "./error-reporting";
import { getServices } from "./services";

const STATUS: Readonly<Record<TriggerOutcome, number>> = {
  ran: 204,
  refused: 401,
  limited: 429,
  // As if there were no such address.
  absent: 404,
};

// Answers the scheduler. The answer says nothing about any job.
export async function answerJobTrigger(request: Request): Promise<Response> {
  let outcome: TriggerOutcome;
  try {
    outcome = await getServices().runJobsOnRequest(request.headers.get("authorization"));
  } catch (error) {
    // Answered here, so that it is reported with private things taken out.
    report(error as Error);
    return new Response(null, { status: 500 });
  }
  const headers = outcome === "refused" ? { "WWW-Authenticate": "Bearer" } : undefined;
  return new Response(null, { status: STATUS[outcome], headers });
}
