// Keeps shared settings in one place across the workspace.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TOOL_THRESHOLDS } from "./measured-tools.mjs";
import { listFiles, listWorkspaces, readJson, repoRoot as repo } from "./repo-files.mjs";
import { START_UP, UNMEASURED } from "./unmeasured-source.mjs";

const read = (file) => readJson(repo, file);
const workspaces = listWorkspaces(repo);
const manifests = ["package.json", ...workspaces.map((dir) => `${dir}/package.json`)];

// Package scripts that run or change something, and so are not checks.
const OPERATING = [
  ...["dev", "start", "generate", "migrate", "app-account"],
  ...["setup-jobs", "publish-content", "send-test-email", "seed", "prepare-storage"],
  ...["first-admin", "reset-second-step"],
];

// Checks that need a database server or Docker, so they are run beside verify.
const BESIDE_VERIFY = ["test:integration", "test:stack", "test:browser", "secrets:scan"];

// The workflow and the actions kept in this repository.
const workflows = listFiles(repo)
  .filter((file) => file.startsWith(".github/") && /\.ya?ml$/.test(file))
  .map((file) => fs.readFileSync(path.join(repo, file), "utf8"));

// What each line of the form `key: value` says, in all of them.
const said = (key) =>
  workflows.flatMap((text) =>
    [...text.matchAll(new RegExp(`^\\s*(?:- )?${key}: (.+)$`, "gm"))].map(([, value]) => value),
  );

const matches = (patterns, file) => patterns.some((pattern) => path.matchesGlob(file, pattern));

// Whether a run measures a source file's coverage.
const covers = ({ test: { coverage } }, source) =>
  matches(coverage.include, source) && !matches(coverage.exclude ?? [], source);

// The runs that measure coverage: in `pnpm verify`, against servers, with Docker.
async function coverageRuns() {
  const loaded = await Promise.all([
    import("../vitest.config.mjs"),
    import("../vitest.integration.config.mjs"),
    import("../vitest.stack.config.mjs"),
  ]);
  return loaded.map((config) => config.default);
}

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
    notChecks.push("db:generate", "db:migrate", "db:seed", "jobs:setup", "content:publish");
    notChecks.push("db:app-account");
    notChecks.push("release", "mail:test", "storage:prepare", "image:build", "compose");
    notChecks.push("admin:first", "admin:reset-second-step");
    notChecks.push(...BESIDE_VERIFY);
    const reached = scriptsReachedFromVerify(scripts);
    const skipped = Object.keys(scripts).filter(
      (name) => !notChecks.includes(name) && !reached.has(name),
    );
    expect(skipped).toEqual([]);
  });

  it("runs verify, the audit and every check beside verify in CI", () => {
    const wanted = ["verify", "audit", ...BESIDE_VERIFY].map((name) => `pnpm ${name}`);
    const run = said("run");
    expect(wanted.filter((command) => !run.includes(command))).toEqual([]);
  });

  // A branch CI never runs on would never be deployed, with nothing said.
  it("deploys only the staging branch, which CI runs on", () => {
    const [ci, deploy] = ["ci", "deploy"].map((name) =>
      fs.readFileSync(path.join(repo, `.github/workflows/${name}.yml`), "utf8"),
    );
    const branches = (text) => /^ +branches: \[(.+)\]$/m.exec(text)?.[1].split(", ");
    expect(branches(ci)).toEqual(["staging", "main"]);
    expect(branches(deploy)).toEqual(["staging"]);
    // By hand and after CI alike.
    expect(deploy).toContain("github.ref == 'refs/heads/staging'");
    expect(deploy).toContain("github.event.workflow_run.head_branch == 'staging'");
    expect(deploy).not.toMatch(/'(refs\/heads\/)?main'/);
  });

  it("verifies in CI with the pinned Node and the oldest allowed", () => {
    const oldest = /^>=(\d+\.\d+\.\d+)$/.exec(read("package.json").engines.node)?.[1];
    expect(said("node")).toEqual([`["", "${oldest}"]`]);
    // The versions listed are the ones installed: each is handed on to the next step.
    const handedOn = ["${{ inputs.node-version }}", "${{ matrix.node }}"];
    expect(said("node-version").toSorted()).toEqual(handedOn);
  });

  it("pins every action it takes from elsewhere to a commit, naming its version", () => {
    const taken = said("uses").filter((action) => !action.startsWith("./"));
    expect(taken.length).toBeGreaterThan(0);
    const pinned = /^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/;
    expect(taken.filter((action) => !pinned.test(action))).toEqual([]);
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
    const [unit, integration] = await coverageRuns();
    const needsDatabase = "packages/db/tests/integration/transaction.test.ts";
    expect(
      matches(unit.test.include, needsDatabase) && !matches(unit.test.exclude, needsDatabase),
    ).toBe(false);
    expect(matches(integration.test.include, needsDatabase)).toBe(true);
    // Each source file's coverage is measured by exactly one of the two.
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

  it("measures every source file's coverage in one run, or names it as unmeasured", async () => {
    const runs = await coverageRuns();
    const sources = listFiles(repo).filter(
      (file) =>
        /\.(?:[mc]?js|jsx|tsx?)$/.test(file) && !/\.test\.|(?:^|\/)tests\/|\.d\.ts$/.test(file),
    );
    expect(sources).toContain("packages/db/bin/migrate.mjs");
    expect(sources).toContain("apps/web/src/instrumentation.ts");
    const wrong = sources.filter(
      (file) =>
        runs.filter((run) => covers(run, file)).length !== (matches(UNMEASURED, file) ? 0 : 1),
    );
    expect(wrong).toEqual([]);
    const stale = UNMEASURED.filter((named) => !sources.some((file) => matches([named], file)));
    expect(stale).toEqual([]);
  });

  it.each(START_UP)("has %s, which no run measures, run by a test", (_, by, shown) => {
    expect(fs.readFileSync(path.join(repo, by), "utf8")).toContain(shown);
  });

  it("fails the unit run on a start-up function of the web app no test reaches", async () => {
    const [{ test }] = await coverageRuns();
    const starting = "apps/web/src/instrumentation*.ts";
    expect(test.coverage.include).toContain(starting);
    expect(test.coverage.thresholds[starting].functions).toBe(100);
  });

  it("fails any run in which a tool has a function no test reaches", async () => {
    for (const { test } of await coverageRuns()) {
      // Commands run as processes of their own are measured too.
      expect(test.coverage.autoAttachSubprocess).toBe(true);
      expect(test.coverage.thresholds).toMatchObject(TOOL_THRESHOLDS);
    }
    expect(Object.values(TOOL_THRESHOLDS).map((limits) => limits.functions)).toEqual([100]);
  });

  it("builds the image with the pinned Node and pnpm", () => {
    const dockerfile = fs.readFileSync(path.join(repo, "docker/Dockerfile"), "utf8");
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
