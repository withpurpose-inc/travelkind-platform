// Tests against a real PostgreSQL server (`docker compose up -d --wait`). Kept
// apart so that `pnpm verify` needs no services.
import { defineConfig } from "vitest/config";
import { SERVER_CODE } from "./tools/server-code.mjs";
import { WEB_ALIASES } from "./tools/test-aliases.mjs";

export default defineConfig({
  resolve: { alias: WEB_ALIASES },
  test: {
    include: ["{apps,packages}/*/tests/integration/**/*.test.ts"],
    globalSetup: "./tools/integration-build.mjs",
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      // The code only a real database can exercise.
      include: SERVER_CODE,
      reportsDirectory: "coverage/integration",
      // House rule: above 90%.
      thresholds: { statements: 91, branches: 91, functions: 91, lines: 91 },
    },
  },
});
