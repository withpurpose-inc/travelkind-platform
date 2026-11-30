import { configDefaults, defineConfig } from "vitest/config";
import { SERVER_CODE } from "./tools/server-code.mjs";
import { WEB_ALIASES } from "./tools/test-aliases.mjs";

export default defineConfig({
  resolve: { alias: WEB_ALIASES },
  test: {
    include: ["{apps,packages}/*/{src,tests}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
    // These need a database (vitest.integration.config.mjs runs them) or the
    // whole app in containers (vitest.stack.config.mjs).
    exclude: [...configDefaults.exclude, "**/tests/integration/**", "**/tests/stack/**"],
    // The rule tests run real tools, which can be slow on a cold machine.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      // Pages are covered by end-to-end tests, and the worker file only starts jobs.
      include: [
        "packages/*/src/**/*.{ts,tsx}",
        "apps/web/src/{features,server,ui}/**/*.{ts,tsx}",
        "apps/web/src/app/**/_components/**/*.{ts,tsx}",
      ],
      // The integration run measures what needs a real server.
      exclude: ["**/*.test.{ts,tsx}", "**/*.d.ts", ...SERVER_CODE],
      // House rule: above 90%.
      thresholds: { statements: 91, branches: 91, functions: 91, lines: 91 },
    },
  },
});
