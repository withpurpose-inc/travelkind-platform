// Which folders count as the workspace's packages.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { writeFixture } from "./fixture-files.mjs";
import { listWorkspaces, unmeasured } from "./repo-files.mjs";

let root;

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tk-workspaces-"));
  for (const folder of ["apps/web", "packages/core"]) {
    writeFixture(root, `${folder}/package.json`, "{}\n");
  }
  // What can be lying beside them: a file an operating system leaves, and a
  // folder left behind when a package was moved or removed.
  writeFixture(root, "apps/.DS_Store", "");
  writeFixture(root, "packages/notes.txt", "");
  writeFixture(root, "apps/left-behind/node_modules/.keep", "");
});

afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe("the workspace's packages", () => {
  it("are the folders under apps and packages that hold a package.json", () => {
    expect(listWorkspaces(root)).toEqual(["apps/web", "packages/core"]);
  });
});

describe("a process that must not be measured for coverage", () => {
  it("is told to write no coverage, and keeps the rest of its settings", () => {
    const before = { NODE_V8_COVERAGE: "/somewhere", KEPT: "yes" };
    expect(unmeasured(before)).toEqual({ NODE_V8_COVERAGE: "", KEPT: "yes" });
    // The settings it was given are not changed.
    expect(before.NODE_V8_COVERAGE).toBe("/somewhere");
  });

  it("writes none, though the process that started it is measured", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "tk-coverage-"));
    try {
      const run = (env) =>
        spawnSync(process.execPath, ["-e", "1"], { env: { ...process.env, ...env } });
      run({ NODE_V8_COVERAGE: folder });
      expect(fs.readdirSync(folder).length).toBeGreaterThan(0);
      fs.rmSync(folder, { recursive: true });
      fs.mkdirSync(folder);
      run(unmeasured({ NODE_V8_COVERAGE: folder }));
      expect(fs.readdirSync(folder)).toEqual([]);
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  });
});
