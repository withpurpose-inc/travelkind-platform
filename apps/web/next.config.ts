import { withSentryConfig } from "@sentry/nextjs/config";
import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// One .env for the whole workspace, at its root. Next.js alone reads only this
// folder. Settings the host already provides win over the file.
const sharedEnv = path.join(import.meta.dirname, "../../.env");
if (existsSync(sharedEnv)) process.loadEnvFile(sharedEnv);

const nextConfig: NextConfig = {
  // A folder holding the server and only the files it needs, for the container
  // image (ADR-09). The app's own packages are above this folder.
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  // Answers don't name what made them (docs/02 §4).
  poweredByHeader: false,
  cacheComponents: true,
  // A form sends an image to the server where no script sends it to the storage:
  // the largest image (MAX_MEDIA_BYTES in core, 5 MB) and the rest of the form.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Error reporting (ADR-11). Nothing is sent from the build: source maps can be
// uploaded once there is an account to take them.
export default withSentryConfig(nextConfig, {
  silent: true,
  telemetry: false,
  sourcemaps: { disable: true },
});
