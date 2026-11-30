// Queues a test email to one address, to show that a deployment delivers mail.
// In worker job mode the worker sends it; in trigger mode this command does.
import { createServices } from "../src/config/services";
import { loadConfig } from "../src/config/load-config";

const [to, ...others] = process.argv.slice(2);
// A second address would be passed over without a word.
if (!to || others.length > 0) {
  throw new Error("Give one address: pnpm mail:test someone@example.test");
}

const services = createServices(loadConfig(process.env), {
  report: (error) => console.error(error),
});
try {
  await services.queueTestEmail(to);
  console.log("The test email is queued.");
  // In trigger mode nothing else may be running to send it.
  await services.runJobsSoon();
} finally {
  await services.close();
}
