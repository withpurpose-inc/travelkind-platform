// Tests of the whole app as its image runs it, under Docker Compose. They build
// the image, which takes minutes, and are run apart: `pnpm test:stack`.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["apps/web/tests/stack/**/*.test.ts"],
    testTimeout: 120_000,
    // Building the image and starting the stack, the first time.
    hookTimeout: 900_000,
  },
});
