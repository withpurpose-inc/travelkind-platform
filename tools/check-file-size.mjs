// Applies the line limit to hand-written files that ESLint doesn't read.
import fs from "node:fs";
import path from "node:path";
import { MAX_FILE_LINES } from "./limits.mjs";
import { listFiles } from "./repo-files.mjs";

const CHECKED = /\.(css|scss|sql|sh)$/;
const GENERATED = /(^|\/)drizzle\//;

export function countLines(text) {
  if (text === "") return 0;
  return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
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
