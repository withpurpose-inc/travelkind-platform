import { configDefaults, defineConfig } from "vitest/config";
import {
  DOCKER_TOOLS,
  SERVER_TOOLS,
  THRESHOLDS,
  TOOL_FILES,
  TOOL_THRESHOLDS,
} from "./tools/measured-tools.mjs";
import { SERVER_CODE } from "./tools/server-code.mjs";
import { WEB_ALIASES } from "./tools/test-aliases.mjs";
import { UNMEASURED } from "./tools/unmeasured-source.mjs";

// What Next.js runs as the server and the browser start.
const STARTING = "apps/web/src/instrumentation*.ts";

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
      // Some tools are commands, which tests run as processes of their own.
      autoAttachSubprocess: true,
      // What no run measures is named in tools/unmeasured-source.mjs.
      include: [
        "packages/*/src/**/*.{ts,tsx}",
        "apps/web/src/{features,server,ui}/**/*.{ts,tsx}",
        "apps/web/src/app/**/_components/**/*.{ts,tsx}",
        STARTING,
        ...TOOL_FILES,
      ],
      // The other runs measure what needs a real server or Docker.
      exclude: [
        ...["**/*.test.{ts,tsx,mjs}", "**/*.d.ts", "**/tests/**"],
        ...[...SERVER_CODE, ...SERVER_TOOLS, ...DOCKER_TOOLS, ...UNMEASURED],
      ],
      thresholds: {
        ...THRESHOLDS,
        ...TOOL_THRESHOLDS,
        [STARTING]: { ...THRESHOLDS, functions: 100 },
      },
    },
  },
});
