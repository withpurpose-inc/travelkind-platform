// A `_components` folder may be imported only from inside its parent folder.
const fs = require("node:fs");
const path = require("node:path");

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function findPrivateFolders(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const child = path.posix.join(directory, entry.name);
      const nested = findPrivateFolders(child);
      return entry.name === "_components" ? [child, ...nested] : nested;
    });
}

// `root` is relative to the directory dependency-cruiser runs in.
function privateFolderRules(root) {
  return findPrivateFolders(root).map((folder) => ({
    name: `private-folder:${folder}`,
    from: { pathNot: `^${escapeRegex(path.posix.dirname(folder))}/` },
    to: { path: `^${escapeRegex(folder)}/` },
  }));
}

module.exports = { privateFolderRules };
