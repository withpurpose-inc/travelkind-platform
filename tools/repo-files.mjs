// Reading the repository, shared by the repository checks and their tests.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// This file sits in tools/, one level below the root.
export const repoRoot = path.resolve(import.meta.dirname, "..");

// Tracked and new files. Ignored files are not listed.
export function listFiles(root) {
  const output = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8" },
  );
  return output.split("\0").filter(Boolean);
}

export function readJson(root, file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
}
