// The web server's log and error reports (docs/02, ADR-11).
import "server-only";
import * as Sentry from "@sentry/nextjs";
import { privateReporting } from "@travelkind/core";
import { captureConsole, createLogger, loadConfig } from "@travelkind/infra";
import type { Instrumentation } from "next";
import { connection } from "next/server";

const log = createLogger();

// Where errors go, or nothing when they are reported nowhere.
function target() {
  const { appEnv, errorReporting } = loadConfig(process.env);
  return errorReporting.dsn ? { dsn: errorReporting.dsn, environment: appEnv } : undefined;
}

// In a deployment, what Next.js and libraries print goes through the log too.
// Development keeps their own form, which is made to be read.
export function startLogging(): void {
  if (process.env.NODE_ENV === "production") captureConsole(log);
}

export function startErrorReporting(): void {
  const to = target();
  if (to) Sentry.init(privateReporting(to));
}

// An error away from any request, or one a route answered for.
export function report(error: Error): void {
  log.error(error);
  Sentry.captureException(error);
}

// An error Next.js caught while answering a request.
export const reportRequestError: Instrumentation.onRequestError = (error, request, context) => {
  log.error(error, { method: request.method, route: context.routePath });
  return Sentry.captureRequestError(error, request, context);
};

// What the browser needs to report errors of its own. The address is public by
// design, and is given as the server runs, so one build serves every place.
export async function answerReportingSettings(): Promise<Response> {
  await connection();
  const to = target();
  const headers = { "Cache-Control": "public, max-age=3600" };
  return to ? Response.json(to, { headers }) : new Response(null, { status: 204, headers });
}
