// Builds the commands a release or an operator runs.
import { build } from "esbuild";
import { NODE_BUNDLE } from "../../tools/node-bundle.mjs";

await build({
  ...NODE_BUNDLE,
  entryPoints: [
    "bin/first-admin.ts",
    "bin/prepare-storage.ts",
    "bin/publish-content.ts",
    "bin/reset-second-step.ts",
    "bin/send-test-email.ts",
    "bin/seed.ts",
    "bin/setup-jobs.ts",
  ],
  outdir: "dist",
  // The setup runs pg-boss's own command, which it finds in the installed package.
  external: [...NODE_BUNDLE.external, "pg-boss"],
});
