// Next.js calls these on the server: once as it starts, before it takes
// requests, and again for each error it catches.
import type { Instrumentation } from "next";

// Both need Node.js, which the edge runtime isn't.
const onNode = () => process.env.NEXT_RUNTIME === "nodejs";

export async function register(): Promise<void> {
  if (!onNode()) return;
  // First, so that nothing printed from here on goes out as it was given, and
  // so that error reporting, which watches the console, wraps the log.
  const { startErrorReporting, startLogging } = await import("./server/error-reporting");
  startLogging();
  const { checkConfiguration } = await import("./server/configuration");
  checkConfiguration();
  startErrorReporting();
}

export const onRequestError: Instrumentation.onRequestError = async (...details) => {
  if (!onNode()) return;
  const { reportRequestError } = await import("./server/error-reporting");
  await reportRequestError(...details);
};
