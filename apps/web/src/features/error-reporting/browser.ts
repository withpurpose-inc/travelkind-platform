// Reporting the browser's errors. The reporting library is fetched only where
// errors are reported somewhere, to spare slow connections (docs/02, ADR-11).
import { privateReporting } from "@travelkind/core";
import type * as Sentry from "@sentry/nextjs";

const SETTINGS = "/api/error-reporting";

let started: Promise<typeof Sentry | undefined> | undefined;

async function start() {
  const answer = await fetch(SETTINGS);
  // 204: errors are reported nowhere.
  if (answer.status !== 200) return undefined;
  const target: Parameters<typeof privateReporting>[0] = await answer.json();
  const library = await import("@sentry/nextjs");
  library.init(privateReporting(target));
  return library;
}

// Starts once. A failure to start must not disturb the page.
export const startBrowserReporting = () => (started ??= start().catch(() => undefined));

export async function reportBrowserError(error: Error): Promise<void> {
  (await startBrowserReporting())?.captureException(error);
}
