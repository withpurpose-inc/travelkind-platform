import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";
import { SERVER_CODE } from "./tools/server-code.mjs";

export default defineConfig({
  resolve: {
    alias: [
      // The "@/" import alias of apps/web/tsconfig.json.
      { find: /^@\//, replacement: path.join(import.meta.dirname, "apps/web/src/") },
      // Next.js supplies "server-only" itself. Server tests get its server version.
      {
        find: /^server-only$/,
        replacement: path.join(
          import.meta.dirname,
          "apps/web/node_modules/next/dist/compiled/server-only/empty.js",
        ),
      },
    ],
  },
  test: {
    include: ["{apps,packages}/*/{src,tests}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
    // These need a database: vitest.integration.config.mjs runs them.
    exclude: [...configDefaults.exclude, "**/tests/integration/**"],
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
