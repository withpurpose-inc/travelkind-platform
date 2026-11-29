import { ConfigError, loadConfig } from "../../src";
import type { Settings } from "./settings";

// The problems the loader reports, or none when it accepts the settings.
export function problemsWith(settings: Settings): ReadonlyArray<string> {
  try {
    loadConfig(settings);
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
  return [];
}
