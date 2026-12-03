// Tests that need Docker: the whole app as its image runs it, under Docker
// Compose; the image's definition and its Server Actions key; and the secret
// scan. They build the image, which takes minutes, and are run apart:
// `pnpm test:stack`.
import { defineConfig } from "vitest/config";
import { DOCKER_TOOLS, THRESHOLDS, TOOL_THRESHOLDS } from "./tools/measured-tools.mjs";

export default defineConfig({
  test: {
    include: [
      "apps/web/tests/stack/**/*.test.ts",
      "packages/infra/tests/stack/**/*.test.ts",
      "tools/tests/stack/**/*.test.mjs",
    ],
    testTimeout: 120_000,
    // Building the image and starting the stack, the first time.
    hookTimeout: 900_000,
    coverage: {
      provider: "v8",
      // The scan's command is run as a process of its own.
      autoAttachSubprocess: true,
      include: DOCKER_TOOLS,
      reportsDirectory: "coverage/docker",
      thresholds: { ...THRESHOLDS, ...TOOL_THRESHOLDS },
    },
  },
});
