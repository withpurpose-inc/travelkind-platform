// Runs vitest with coverage, and fails when the coverage report had to leave a
// file out. Such a file silently drops from the figures: v8 coverage reads source
// as it is, and a file it can't parse goes unmeasured.
import { spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";

// The files the report says it left out.
const LEFT_OUT = /Failed to parse (\S+)\. Excluding it from coverage\./g;

export const leftOut = (output) =>
  [...stripVTControlCharacters(output).matchAll(LEFT_OUT)].map(([, file]) => file);

if (process.argv[1] === import.meta.filename) {
  const run = spawn("vitest", ["run", "--coverage", ...process.argv.slice(2)], {
    stdio: ["inherit", "pipe", "pipe"],
  });
  let output = "";
  for (const [stream, into] of [
    [run.stdout, process.stdout],
    [run.stderr, process.stderr],
  ]) {
    stream.on("data", (chunk) => {
      output += chunk;
      into.write(chunk);
    });
  }
  run.on("close", (code) => {
    const files = leftOut(output);
    if (files.length > 0) {
      console.error(`\nThe coverage report left out files it could not read:\n${files.join("\n")}`);
    }
    process.exitCode = code || (files.length > 0 ? 1 : 0);
  });
}
