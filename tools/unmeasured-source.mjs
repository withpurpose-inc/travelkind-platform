// The hand-written source whose coverage no run measures, and why (docs/02 §3).
// Every other file is measured by exactly one run.

// Start-up files that tests run only as built, in processes of their own. Mapping
// the built files back to source in the integration run would distort the figures
// of the code bundled into them.
// Each is named with a test, or a helper of tests, that runs it, and with the
// words there that show it does.
const TEST_APP = "tools/test-app.ts";
const STACK_TEST = "apps/web/tests/stack/stack.test.ts";
export const START_UP = [
  ["apps/web/src/proxy.ts", "apps/web/tests/integration/security.test.ts", "startWebServer("],
  ["apps/worker/src/main.ts", "apps/worker/tests/integration/worker.test.ts", "dist/main.js"],
  [
    "packages/infra/bin/setup-jobs.ts",
    "packages/infra/tests/integration/jobs/command.test.ts",
    'releaseCommand("setup-jobs.js")',
  ],
  ["packages/infra/bin/publish-content.ts", TEST_APP, "dist/publish-content.js"],
  ["packages/infra/bin/send-test-email.ts", TEST_APP, "dist/send-test-email.js"],
  [
    "packages/infra/bin/prepare-storage.ts",
    "packages/infra/tests/integration/storage/prepare-command.test.ts",
    "dist/prepare-storage.js",
  ],
  ["packages/infra/bin/seed.ts", TEST_APP, "dist/seed.js"],
  ["packages/infra/bin/first-admin.ts", STACK_TEST, "release/dist/first-admin.js"],
  ["packages/infra/bin/reset-second-step.ts", STACK_TEST, "release/dist/reset-second-step.js"],
];

export const UNMEASURED = [
  // Settings, read by the tool each one sets up.
  "**/*.config.{mjs,ts}",
  "eslint.shared.mjs",
  ".dependency-cruiser.cjs",
  // Builds. One that fails stops what needed it.
  "{apps,packages}/*/build.mjs",
  // Runs in Vitest's own process before the tests, which coverage does not watch.
  "tools/integration-build.mjs",
  "tools/integration-buckets.ts",
  // Pages and what frames them, which the browser tests cover.
  "apps/web/src/app/**/{page,layout,error,not-found,global-error}.tsx",
  "apps/web/src/app/fonts.ts",
  // Server Actions: each hands its form straight to a function in server/, which
  // is measured. The browser tests send the forms.
  "apps/web/src/{app,features}/**/actions.ts",
  ...START_UP.map(([file]) => file),
];
