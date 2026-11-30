// Writes a file of a made-up repository or package that a test builds.
import fs from "node:fs";
import path from "node:path";

// `file` is relative to `root`. Folders on the way are made.
export function writeFixture(root, file, content) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}
