// Start-up file for `worker` job mode (docs/02-architecture.md, ADR-08).
import * as Sentry from "@sentry/node";
import { privateReporting } from "@travelkind/core";
import { captureConsole, createLogger, createServices, loadConfigOrExit } from "@travelkind/infra";

// How long reports still on their way are given as the worker stops.
const REPORTS_MS = 2000;

const log = createLogger();
// What libraries print goes through the log too.
captureConsole(log);
const config = loadConfigOrExit(process.env);
// Off unless there is somewhere to report to (ADR-11).
const { dsn } = config.errorReporting;
if (dsn) {
  Sentry.init({
    ...privateReporting({ dsn, environment: config.appEnv }),
    // Hooks for tracing, which is off, and which can't work in a one-file build.
    enableRuntimeChannelInjection: false,
  });
}
const report = (error: Error) => {
  log.error(error);
  Sentry.captureException(error);
};
const services = createServices(config, { report });
const sendReports = () => Sentry.close(REPORTS_MS);
const finish = async () => {
  await services.close();
  await sendReports();
};

try {
  const worker = await services.startWorker();
  const SIGNALS = ["SIGTERM", "SIGINT"] as const;
  // A host asks the process to stop. Jobs in progress are given time to finish.
  const stop = async (signal: string) => {
    log.info(`Received ${signal}: stopping the job worker.`);
    await worker.stop();
    await finish();
    log.info("The job worker has stopped.");
  };
  // Only the first signal of either kind: with nothing listening, a second one
  // stops the process at once.
  const onSignal = (signal: string) => {
    for (const each of SIGNALS) process.off(each, onSignal);
    stop(signal).catch(async (error: Error) => {
      report(error);
      // Ending at once would lose the report.
      await sendReports();
      process.exit(1);
    });
  };
  for (const each of SIGNALS) process.on(each, onSignal);
  log.info("The job worker is running.");
} catch (error) {
  // It could not start.
  report(error as Error);
  process.exitCode = 1;
  await finish();
}
