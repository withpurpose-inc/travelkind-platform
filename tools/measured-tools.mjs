// Which test run measures the coverage of the repository's tools (docs/02 §3):
// each file is measured by one. A new file falls to the run `pnpm verify` makes.
export const TOOL_FILES = ["tools/**/*.{cjs,mjs,ts}", "packages/db/bin/**/*.mjs"];

// Measured by the integration run: what needs a real server, and the helpers its
// tests use.
export const SERVER_TOOLS = [
  "packages/db/bin/**/*.mjs",
  "tools/{error-ingest,failing-database,mail-catcher,queue-time}.ts",
  "tools/{scripted-mail-server,test-app,test-database,web-server}.ts",
];

// Measured by the run that needs Docker.
export const DOCKER_TOOLS = ["tools/secret-scan.mjs", "tools/stack.ts"];

// Not measured: it runs in Vitest's own process before the tests, which coverage
// does not watch.
export const UNMEASURED = ["tools/integration-build.mjs"];

// House rule: above 90%. For the tools, every function must also be run, so that
// one no test reaches fails the run among the many that are reached.
export const THRESHOLDS = { statements: 91, branches: 91, functions: 91, lines: 91 };
export const TOOL_THRESHOLDS = {
  "{tools,packages/db/bin}/**": { ...THRESHOLDS, functions: 100 },
};
