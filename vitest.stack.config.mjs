// Tests that need Docker: the whole app as its image runs it, under Docker
// Compose, and the secret scan. They build the image, which takes minutes, and
// are run apart: `pnpm test:stack`.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["apps/web/tests/stack/**/*.test.ts", "tools/tests/stack/**/*.test.mjs"],
    testTimeout: 120_000,
    // Building the image and starting the stack, the first time.
    hookTimeout: 900_000,
  },
});
