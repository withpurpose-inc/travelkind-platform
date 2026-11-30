// Builds the worker: one file that needs only Node to run.
import { build } from "esbuild";
import { NODE_BUNDLE } from "../../tools/node-bundle.mjs";

await build({ ...NODE_BUNDLE, entryPoints: ["src/main.ts"], outfile: "dist/main.js" });
