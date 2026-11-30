// Start-up file for `worker` job mode (docs/02-architecture.md, ADR-08).
import { createServices, loadConfig } from "@travelkind/infra";

const report = (error: Error) => console.error(error);
const services = createServices(loadConfig(process.env), { report });

try {
  const worker = await services.startWorker();
  const SIGNALS = ["SIGTERM", "SIGINT"] as const;
  // A host asks the process to stop. Jobs in progress are given time to finish.
  const stop = async (signal: string) => {
    console.log(`Received ${signal}: stopping the job worker.`);
    await worker.stop();
    await services.close();
    console.log("The job worker has stopped.");
  };
  // Only the first signal of either kind: with nothing listening, a second one
  // stops the process at once.
  const onSignal = (signal: string) => {
    for (const each of SIGNALS) process.off(each, onSignal);
    stop(signal).catch((error: Error) => {
      report(error);
      process.exit(1);
    });
  };
  for (const each of SIGNALS) process.on(each, onSignal);
  console.log("The job worker is running.");
} catch (error) {
  await services.close();
  throw error;
}
