// A parameter property, an enum or a namespace can't be type-stripped, so tools
// and the coverage report can't read it: the type check refuses them.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { writeFixture } from "./fixture-files.mjs";
import { repoRoot } from "./repo-files.mjs";

const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
// Inside the repository, so that the base configuration and the libraries resolve.
const scratch = path.join(repoRoot, "node_modules/.erasable-tests");
let project;

beforeEach(() => {
  fs.mkdirSync(scratch, { recursive: true });
  project = fs.mkdtempSync(path.join(scratch, "project-"));
  writeFixture(
    project,
    "tsconfig.json",
    JSON.stringify({ extends: path.join(repoRoot, "tsconfig.base.json"), include: ["*.ts"] }),
  );
});
afterEach(() => fs.rmSync(project, { recursive: true, force: true }));

const check = (source) => {
  writeFixture(project, "a.ts", source);
  return spawnSync(process.execPath, [tsc, "-p", project], { encoding: "utf8" });
};

describe("the type check", () => {
  it("passes syntax that can be stripped", () => {
    const run = check(
      "export class Failure extends Error {\n  readonly to: string;\n  constructor(to: string) {\n    super(to);\n    this.to = to;\n  }\n}\n",
    );
    expect(run.stdout).toBe("");
    expect(run.status).toBe(0);
  });

  it.each([
    ["a parameter property", "export class A { constructor(readonly to: string) {} }\n"],
    ["an enum", "export enum Kind { One }\n"],
    ["a namespace with code", "export namespace Space { export const one = 1; }\n"],
  ])("refuses %s", (_, source) => {
    const run = check(source);
    expect(run.status).not.toBe(0);
    expect(run.stdout).toContain("erasableSyntaxOnly");
  });
});
