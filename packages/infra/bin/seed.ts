// Seeds the database of the settings with made-up records. Never production.
import { seedDatabase } from "../src/config/seed";
import { loadConfigOrExit } from "../src/config/start-config";
import { createLogger } from "../src/observability/log";

const config = loadConfigOrExit(process.env);
try {
  await seedDatabase(config);
  console.log("The fictional records are in place.");
} catch (error) {
  createLogger().error(error);
  process.exitCode = 1;
}
