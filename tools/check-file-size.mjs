// Applies the line limit to hand-written files that ESLint doesn't read.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { MAX_FILE_LINES } from "./limits.mjs";

const CHECKED = /\.(css|scss|sql|sh)$/;
const GENERATED = /(^|\/)drizzle\//;

export function countLines(text) {
  if (text === "") return 0;
  return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}

// Tracked and new files. Ignored files are not listed.
function listFiles(root) {
  const output = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8" },
  );
  return output.split("\0").filter(Boolean);
}

export function findOversized(root) {
  return listFiles(root)
    .filter((file) => CHECKED.test(file) && !GENERATED.test(file))
    .filter((file) => fs.existsSync(path.join(root, file)))
    .map((file) => ({
      file,
      lines: countLines(fs.readFileSync(path.join(root, file), "utf8")),
    }))
    .filter((entry) => entry.lines > MAX_FILE_LINES);
}

if (process.argv[1] === import.meta.filename) {
  const oversized = findOversized(process.cwd());
  for (const { file, lines } of oversized) {
    console.error(`${file}: ${lines} lines, limit ${MAX_FILE_LINES}`);
  }
  if (oversized.length > 0) process.exitCode = 1;
}
