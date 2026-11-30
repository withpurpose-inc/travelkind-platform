// Which folders count as the workspace's packages.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { writeFixture } from "./fixture-files.mjs";
import { listWorkspaces } from "./repo-files.mjs";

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
