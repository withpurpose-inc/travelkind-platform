// The test run fails when the coverage report leaves a file out, so that a file
// can't drop from the figures unseen.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { leftOut } from "./measured-run.mjs";
import { repoRoot } from "./repo-files.mjs";
import { writeFixture } from "./fixture-files.mjs";

const RUN = path.join(repoRoot, "tools/measured-run.mjs");
const LINE = (file) => `Failed to parse ${file}. Excluding it from coverage.`;

describe("the files a coverage report says it left out", () => {
  it("are read from its output, colours or not", () => {
    const output = `ok\n${LINE("file:///a/one.ts")}\n \u001b[31m${LINE("file:///a/two.ts")}\u001b[0m\n`;
    expect(leftOut(output)).toEqual(["file:///a/one.ts", "file:///a/two.ts"]);
  });

  it("are none where the output says nothing of it", () => {
    expect(leftOut("Tests  5 passed\nFailed to parse a file in a test\n")).toEqual([]);
  });
});

// A `vitest` that says what it is told to, found before the real one.
let stubs;
beforeEach(() => {
  stubs = fs.mkdtempSync(path.join(os.tmpdir(), "measured-run-"));
});
afterEach(() => fs.rmSync(stubs, { recursive: true, force: true }));

function runWith(script, ...args) {
  writeFixture(stubs, "vitest", `#!${process.execPath}\n${script}\n`);
  fs.chmodSync(path.join(stubs, "vitest"), 0o755);
  return spawnSync(process.execPath, [RUN, ...args], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${stubs}${path.delimiter}${process.env.PATH}` },
  });
}

describe("the measured run", () => {
  it("passes what vitest says on, and its success", () => {
    const run = runWith('console.log("all fine"); console.error("a warning");');
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("all fine");
    expect(run.stderr).toContain("a warning");
  });

  it("asks for a run with coverage, and gives the rest of what it was given", () => {
    const run = runWith("console.log(JSON.stringify(process.argv.slice(2)));", "--config", "x.mjs");
    expect(JSON.parse(run.stdout)).toEqual(["run", "--coverage", "--config", "x.mjs"]);
  });

  it("fails, naming the file, when the report left one out, though every test passed", () => {
    const run = runWith(`console.log(${JSON.stringify(LINE("file:///a/left-out.ts"))});`);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("file:///a/left-out.ts");
  });

  it("fails as vitest fails, whatever it says of coverage", () => {
    expect(runWith("process.exit(3);").status).toBe(3);
    expect(runWith(`console.log(${JSON.stringify(LINE("f"))}); process.exit(2);`).status).toBe(2);
  });
});
