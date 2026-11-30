// Import names the web app's own build supplies, for tests run by Vitest.
import path from "node:path";
import { repoRoot } from "./repo-files.mjs";

export const WEB_ALIASES = [
  // The "@/" import alias of apps/web/tsconfig.json.
  { find: /^@\//, replacement: path.join(repoRoot, "apps/web/src/") },
  // Next.js supplies "server-only" itself. Server tests get its server version.
  {
    find: /^server-only$/,
    replacement: path.join(
      repoRoot,
      "apps/web/node_modules/next/dist/compiled/server-only/empty.js",
    ),
  },
];
