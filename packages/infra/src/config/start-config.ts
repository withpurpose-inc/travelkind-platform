// The settings a program starts with.
import { createLogger } from "../observability/log";
import { loadConfig, type Config } from "./load-config";

// Settings that can't be used are logged, as anything else that goes wrong is,
// and the program ends with a failure.
export function loadConfigOrExit(environment: Parameters<typeof loadConfig>[0]): Config {
  try {
    return loadConfig(environment);
  } catch (error) {
    createLogger().error(error);
    process.exit(1);
  }
}
