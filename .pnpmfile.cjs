// Changes made to other packages' own manifests as pnpm installs them.

// Better Auth can work with these, and the app uses none of those parts. Left
// in, pnpm gives it the workspace's own copies, so the release step would carry
// the web framework and the build and test tools (a stack test checks).
const UNUSED_BY_BETTER_AUTH = ["drizzle-kit", "next", "react", "react-dom", "vitest"];

function readPackage(manifest) {
  if (manifest.name === "better-auth") {
    for (const name of UNUSED_BY_BETTER_AUTH) {
      delete manifest.peerDependencies?.[name];
      delete manifest.peerDependenciesMeta?.[name];
    }
  }
  return manifest;
}

module.exports = { hooks: { readPackage } };
