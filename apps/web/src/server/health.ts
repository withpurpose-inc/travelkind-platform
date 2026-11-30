// The health checks as hosts and monitors ask them (docs/02, ADR-08 and ADR-09).
import "server-only";
import { connection } from "next/server";
import { getServices } from "./services";

// The status says it all: 200 when well, 503 when not. Nothing says what is
// wrong, and no answer may be kept for later.
async function answer(isWell: () => Promise<boolean>): Promise<Response> {
  // Asked anew on each request, never when the app is built.
  await connection();
  const status = (await isWell()) ? 200 : 503;
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

// For the host: whether this server can do its work.
export const answerHealth = (): Promise<Response> => answer(() => getServices().health.isUp());

// For a monitor: whether messages are being sent. Kept apart, so that a stalled
// queue doesn't make a host restart the web app.
export const answerDeliveryHealth = (): Promise<Response> =>
  answer(() => getServices().health.isDelivering());
