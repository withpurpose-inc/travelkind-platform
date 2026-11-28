// Keeps shared settings in one place across the workspace.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readJson, repoRoot as repo } from "./repo-files.mjs";

const read = (file) => readJson(repo, file);
const workspaces = ["apps", "packages"].flatMap((group) =>
  fs.readdirSync(path.join(repo, group)).map((name) => `${group}/${name}`),
);
const manifests = ["package.json", ...workspaces.map((dir) => `${dir}/package.json`)];

describe("workspace configuration", () => {
  it("takes every dependency used twice from the catalog", () => {
    const uses = new Map();
    for (const file of manifests) {
      const { dependencies = {}, devDependencies = {} } = read(file);
      for (const [name, version] of Object.entries({ ...dependencies, ...devDependencies })) {
        if (version.startsWith("workspace:")) continue;
        uses.set(name, [...(uses.get(name) ?? []), `${file} ${version}`]);
      }
    }
    const repeated = [...uses.values()]
      .filter((found) => found.length > 1)
      .flat()
      .filter((use) => !use.endsWith(" catalog:"));
    expect(repeated).toEqual([]);
  });

  it("runs every root check script from verify", () => {
    const { scripts } = read("package.json");
    const notChecks = ["dev", "start:web", "start:worker", "test:watch", "format", "verify"];
    const reached = new Set();
    const follow = (name) => {
      for (const [, next] of scripts[name].matchAll(/pnpm ([a-z][\w:-]*)/g)) {
        if (next in scripts && !reached.has(next)) {
          reached.add(next);
          follow(next);
        }
      }
    };
    follow("verify");
    const skipped = Object.keys(scripts).filter(
      (name) => !notChecks.includes(name) && !reached.has(name),
    );
    expect(skipped).toEqual([]);
  });

  it("builds every TypeScript config on the shared base", () => {
    const chains = workspaces.map((dir) => {
      let file = path.join(repo, dir, "tsconfig.json");
      while (read(path.relative(repo, file)).extends) {
        file = path.resolve(path.dirname(file), read(path.relative(repo, file)).extends);
      }
      return [dir, path.basename(file)];
    });
    expect(chains).toEqual(workspaces.map((dir) => [dir, "tsconfig.base.json"]));
  });
});
