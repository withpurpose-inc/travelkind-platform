// Tests against a real PostgreSQL server (`pnpm compose up -d --wait`). Kept
// apart so that `pnpm verify` needs no services.
import { defineConfig } from "vitest/config";
import { SERVER_TOOLS, THRESHOLDS, TOOL_THRESHOLDS } from "./tools/measured-tools.mjs";
import { SERVER_CODE } from "./tools/server-code.mjs";
import { WEB_ALIASES } from "./tools/test-aliases.mjs";

export default defineConfig({
  resolve: { alias: WEB_ALIASES },
  test: {
    include: [
      "{apps,packages}/*/tests/integration/**/*.test.ts",
      "tools/tests/integration/**/*.test.ts",
    ],
    globalSetup: ["./tools/integration-build.mjs", "./tools/integration-buckets.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      // The migrate command is run as a process of its own.
      autoAttachSubprocess: true,
      // The code only a real database can exercise, and the tools that serve it.
      include: [...SERVER_CODE, ...SERVER_TOOLS],
      reportsDirectory: "coverage/integration",
      thresholds: { ...THRESHOLDS, ...TOOL_THRESHOLDS },
    },
  },
});
