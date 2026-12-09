// How a start-up file is bundled for Node, with the app's own packages inside.
// Each package that has one passes these to esbuild.

// Some libraries use Node's older `require`, which a bundle of new-style modules
// has only if it makes one. Without it the bundle builds and then dies at start.
const REQUIRE = [
  // Named apart from any import of it inside the bundle.
  'import { createRequire as requireFor } from "node:module";',
  "const require = requireFor(import.meta.url);",
].join("\n");

export const NODE_BUNDLE = {
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  // As the packages' TypeScript settings have it.
  jsx: "automatic",
  banner: { js: REQUIRE },
  // Native, so it is installed beside the bundle rather than inside it, and
  // loaded only by what reads an image.
  external: ["sharp"],
  logLevel: "info",
};
