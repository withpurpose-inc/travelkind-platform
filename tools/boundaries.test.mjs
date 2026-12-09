// Runs the real dependency rules against a throwaway copy of the repo layout.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";
import { allowed, cyclePartner, generated, rejected, targets } from "./boundary-cases.mjs";
import { writeFixture } from "./fixture-files.mjs";
import { repoRoot as repo } from "./repo-files.mjs";

const config = path.join(repo, ".dependency-cruiser.cjs");
const cli = path.join(repo, "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs");
const STUBS = [
  "drizzle-orm",
  "pg",
  "stripe",
  "better-auth",
  "pg-boss",
  "mailgun.js",
  "nodemailer",
  "next",
  "zod",
  "@aws-sdk/client-s3",
  "sharp",
];
let root;
let violations;

const write = (file, content) => writeFixture(root, file, content);

// Web server files carry the guard, except the case that tests its absence.
function source(file, specifiers) {
  const guarded = file.startsWith("apps/web/src/server/") && !file.endsWith("unguarded.ts");
  const imports = [...(guarded ? ["server-only"] : []), ...specifiers];
  const lines = imports.filter(Boolean).map((name) => `import "${name}";`);
  return [...lines, "export {};", ""].join("\n");
}

function buildFixture() {
  const files = new Map(targets.map((file) => [file, []]));
  for (const [file, specifier] of [...allowed, ...generated]) files.set(file, [specifier]);
  for (const [, file, specifier] of rejected) files.set(file, [specifier]);
  files.set(cyclePartner[0], [cyclePartner[1]]);
  for (const [file, specifiers] of files) write(file, source(file, specifiers));

  for (const name of ["core", "db", "infra"]) {
    const manifest = `packages/${name}/package.json`;
    write(manifest, fs.readFileSync(path.join(repo, manifest), "utf8"));
    const link = path.join(root, "node_modules/@travelkind", name);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(path.join(root, "packages", name), link, "dir");
  }
  for (const name of STUBS) {
    write(`node_modules/${name}/package.json`, JSON.stringify({ name, main: "index.js" }));
    write(`node_modules/${name}/index.js`, "module.exports = {};\n");
  }
  for (const tsconfig of ["tsconfig.base.json", "apps/web/tsconfig.json"]) {
    write(tsconfig, fs.readFileSync(path.join(repo, tsconfig), "utf8"));
  }
}

beforeAll(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "tk-bounds-")));
  buildFixture();
  const run = spawnSync(
    process.execPath,
    [cli, "apps", "packages", "--config", config, "--output-type", "json"],
    { cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
  );
  assert.ok(run.stdout.startsWith("{"), run.stderr);
  violations = JSON.parse(run.stdout).summary.violations;
});

afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe("dependency rules", () => {
  for (const [rule, file, specifier] of rejected) {
    it(`${rule} rejects "${specifier}" in ${file}`, () => {
      const found = violations.filter((v) => v.from === file).map((v) => v.rule.name);
      assert.ok(found.includes(rule), `got: ${found.join(", ") || "nothing"}`);
    });
  }

  for (const [file] of generated) {
    it(`reads nothing in ${file}`, () => {
      assert.deepEqual(
        violations.filter((v) => v.from === file),
        [],
      );
    });
  }

  it("allows every permitted import", () => {
    const bad = new Set(rejected.map(([, file]) => file));
    const unexpected = violations
      .filter((v) => !bad.has(v.from))
      .map((v) => `${v.rule.name}: ${v.from} -> ${v.to}`);
    assert.deepEqual(unexpected, []);
  });

  it("has a rejected example for every rule", () => {
    const previous = process.cwd();
    process.chdir(root);
    const loaded = createRequire(import.meta.url)(config);
    process.chdir(previous);
    const names = [...loaded.forbidden, ...loaded.required].map((rule) => rule.name);
    const covered = new Set(rejected.map(([rule]) => rule));
    // The first feature level has nothing above it, so it has no layer rule.
    assert.deepEqual(
      names.filter((name) => !covered.has(name)),
      [],
    );
  });
});
