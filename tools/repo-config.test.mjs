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

// Package scripts that run or change something, and so are not checks.
const OPERATING = [
  ...["dev", "start", "generate", "migrate"],
  ...["setup-jobs", "send-test-email", "seed"],
];

// Every root script that `pnpm verify` runs, directly or through another.
function scriptsReachedFromVerify(scripts) {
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
  return reached;
}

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
    // These write migrations, or change a database as a release or an operator does.
    notChecks.push("db:generate", "db:migrate", "db:seed", "jobs:setup", "release", "mail:test");
    // Need a database server, or Docker, so they are run beside verify (CI gets
    // jobs for them).
    notChecks.push("test:integration", "test:stack", "test:browser");
    const reached = scriptsReachedFromVerify(scripts);
    const skipped = Object.keys(scripts).filter(
      (name) => !notChecks.includes(name) && !reached.has(name),
    );
    expect(skipped).toEqual([]);
  });

  it("runs every workspace check from verify", () => {
    const { scripts } = read("package.json");
    const run = new Set(
      [...scriptsReachedFromVerify(scripts)].flatMap((name) =>
        scripts[name].split("&&").map((command) => command.trim()),
      ),
    );
    const skipped = workspaces.flatMap((dir) => {
      const { name, scripts: own = {} } = read(`${dir}/package.json`);
      return Object.keys(own)
        .filter((script) => !OPERATING.includes(script))
        .filter((script) => !run.has(`pnpm -r ${script}`))
        .filter((script) => !run.has(`pnpm --filter ${name} ${script}`))
        .map((script) => `${name}: ${script}`);
    });
    expect(skipped).toEqual([]);
  });

  it("lets no check failure pass silently", () => {
    const { scripts } = read("package.json");
    const commands = [
      ...["verify", ...scriptsReachedFromVerify(scripts)].map((name) => scripts[name]),
      ...workspaces.flatMap((dir) => Object.values(read(`${dir}/package.json`).scripts ?? {})),
    ];
    // Only "&&" may join commands. ";", "||", "|" and "&" can hide a failure.
    const joinedUnsafely = commands.filter((command) => /[;|&]/.test(command.replaceAll("&&", "")));
    expect(joinedUnsafely).toEqual([]);
  });

  it("keeps the tests that need a database out of verify, and runs them elsewhere", async () => {
    const [{ default: unit }, { default: integration }] = await Promise.all([
      import("../vitest.config.mjs"),
      import("../vitest.integration.config.mjs"),
    ]);
    const needsDatabase = "packages/db/tests/integration/transaction.test.ts";
    const matches = (patterns) =>
      patterns.some((pattern) => path.matchesGlob(needsDatabase, pattern));
    expect(matches(unit.test.include) && !matches(unit.test.exclude)).toBe(false);
    expect(matches(integration.test.include)).toBe(true);
    // Each source file's coverage is measured by exactly one of the two.
    const covers = ({ test: { coverage } }, source) =>
      coverage.include.some((pattern) => path.matchesGlob(source, pattern)) &&
      !(coverage.exclude ?? []).some((pattern) => path.matchesGlob(source, pattern));
    const measuredBy = (source) => [covers(unit, source), covers(integration, source)];
    const server = [
      "db/src/transaction.ts",
      "infra/src/adapters/jobs/pg-boss/run.ts",
      "infra/src/adapters/email/smtp/index.ts",
      "infra/src/config/services.ts",
    ].map((source) => `packages/${source}`);
    server.push(
      "apps/web/src/server/health.ts",
      "apps/web/src/server/jobs.ts",
      "apps/web/src/server/services.ts",
      "apps/web/src/app/api/jobs/run/route.ts",
    );
    for (const source of server) {
      expect(measuredBy(source), source).toEqual([false, true]);
    }
    const memory = [
      "packages/infra/src/adapters/jobs/fake/index.ts",
      "packages/infra/src/jobs/queues.ts",
      "apps/web/src/server/configuration.ts",
    ];
    for (const source of memory) {
      expect(measuredBy(source), source).toEqual([true, false]);
    }
  });

  it("builds the image with the pinned Node and pnpm", () => {
    const dockerfile = fs.readFileSync(path.join(repo, "Dockerfile"), "utf8");
    const argument = (name) => new RegExp(`^ARG ${name}=(\\S+)$`, "m").exec(dockerfile)?.[1];
    const node = fs.readFileSync(path.join(repo, ".nvmrc"), "utf8").trim();
    expect(argument("NODE_VERSION")).toBe(node);
    expect(`pnpm@${argument("PNPM_VERSION")}`).toBe(read("package.json").packageManager);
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
