import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The "@/" import alias of apps/web/tsconfig.json.
  resolve: {
    alias: [{ find: /^@\//, replacement: path.join(import.meta.dirname, "apps/web/src/") }],
  },
  test: {
    include: ["{apps,packages}/*/{src,tests}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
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
      exclude: ["**/*.test.{ts,tsx}", "**/*.d.ts"],
      // House rule: above 90%.
      thresholds: { statements: 91, branches: 91, functions: 91, lines: 91 },
    },
  },
});
