// The secret scan, run for real against scratch repositories. Needs Docker.
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { writeFixture } from "../../fixture-files.mjs";
import { scanCommand, scanForSecrets } from "../../secret-scan.mjs";

let folder;
let repository;

const git = (...args) => execFileSync("git", ["-C", repository, ...args], { encoding: "utf8" });

function commit(file, content) {
  writeFixture(repository, file, content);
  git("add", "--all");
  git("commit", "--quiet", "--message", `change ${file}`);
}

// A password made now, so that none is written here for the scan to find.
const madeNow = () => randomBytes(16).toString("hex");
const address = (password) => `url = "postgresql://admin:${password}@db.internal:5432/app"\n`;

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "tk-secrets-"));
  repository = path.join(folder, "repository");
  execFileSync("git", ["init", "--quiet", "--initial-branch", "main", repository]);
  git("config", "user.email", "scan-test@example.test");
  git("config", "user.name", "Scan test");
  commit("notes.txt", "nothing to hide\n");
});
afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

const verdict = () => {
  const { status, stdout, stderr } = scanForSecrets(repository);
  return { status, output: stdout + stderr };
};

// Found means the scan fails and says where.
function expectFound(file) {
  const { status, output } = verdict();
  expect(status, output).toBe(1);
  expect(output).toContain(file);
}

describe("the secret scan", () => {
  it("passes a repository holding nothing secret", () => {
    const { status, output } = verdict();
    expect(status, output).toBe(0);
    expect(output).toContain("no leaks found");
  });

  it("finds a secret that a later commit removed", () => {
    commit("removed.txt", address(madeNow()));
    commit("removed.txt", "gone\n");
    expectFound("removed.txt");
  });

  it("finds a secret on another branch", () => {
    git("switch", "--quiet", "--create", "side");
    commit("branch.txt", address(madeNow()));
    git("switch", "--quiet", "main");
    expectFound("branch.txt");
  });

  it("finds a secret written while merging two branches", () => {
    git("switch", "--quiet", "--create", "side");
    commit("notes.txt", "one side\n");
    git("switch", "--quiet", "main");
    commit("notes.txt", "the other side\n");
    // Stops for the clash, which the next commit settles.
    spawnSync("git", ["-C", repository, "merge", "side"]);
    commit("notes.txt", address(madeNow()));
    expect(git("rev-list", "--merges", "--count", "HEAD").trim()).toBe("1");
    expectFound("notes.txt");
  });

  it("isn't talked out of it by a comment in the file", () => {
    const excused = `${address(madeNow()).trimEnd()} # gitleaks:allow betterleaks:allow\n`;
    commit("excused.txt", excused);
    expectFound("excused.txt");
  });

  it("never shows the secret it found", () => {
    const password = madeNow();
    commit("shown.txt", address(password));
    const { output } = verdict();
    expect(output).toContain("REDACTED");
    expect(output).not.toContain(password);
  });

  it("lets a listed made-up value through in its own file", () => {
    commit("docker/compose.yaml", "POSTGRES_PASSWORD: travelkind\n");
    const { status, output } = verdict();
    expect(status, output).toBe(0);
  });

  it.each([
    ["the same value in another file", "other.yaml", "POSTGRES_PASSWORD: travelkind\n"],
    ["another value in that file", "docker/compose.yaml", `POSTGRES_PASSWORD: ${madeNow()}\n`],
  ])("doesn't let through %s", (_, file, content) => {
    commit(file, content);
    expectFound(file);
  });

  it("refuses a clone that lacks older commits", () => {
    commit("removed.txt", address(madeNow()));
    commit("removed.txt", "gone\n");
    const shallow = path.join(folder, "shallow");
    execFileSync("git", ["clone", "--quiet", "--depth", "1", `file://${repository}`, shallow]);
    expect(() => scanForSecrets(shallow)).toThrow("lacks older commits");
  });

  it("says why when Docker can't be run", () => {
    const nowhere = { env: { PATH: folder } };
    expect(() => scanForSecrets(repository, nowhere)).toThrow("spawnSync docker ENOENT");
  });

  it.each([
    ["passes", "nothing to hide\n", 0],
    ["fails", address(madeNow()), 1],
  ])("as a command, %s with the scan's own verdict", (_, content, status) => {
    commit("command.txt", content);
    const command = path.join(import.meta.dirname, "../../secret-scan.mjs");
    const run = spawnSync(process.execPath, [command, repository], { encoding: "utf8" });
    expect(run.status, run.stdout + run.stderr).toBe(status);
  });

  it("gives the scanner no network, and files it can only read", () => {
    const command = scanCommand(repository);
    expect(command.join(" ")).toContain("--network none");
    const mounted = command.filter((_, index) => command[index - 1] === "--volume");
    expect(mounted.length).toBeGreaterThan(0);
    expect(mounted.filter((mount) => !mount.endsWith(":ro"))).toEqual([]);
  });
});
