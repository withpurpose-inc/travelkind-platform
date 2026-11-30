// Builds the worker as it is deployed and starts it.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { exampleEnv } from "../../../tools/example-env";
import { ABSENT_DATABASE } from "../../../tools/failing-database";

const worker = path.resolve(import.meta.dirname, "..");
// The documented developer settings are the valid example.
const LOCAL = exampleEnv();

const run = (command: string, args: string[], env: typeof LOCAL = {}) =>
  spawnSync(command, args, {
    cwd: worker,
    encoding: "utf8",
    // Only what is given: settings on this machine must not leak into the test.
    env: { PATH: process.env.PATH, ...env },
  });

const start = (env: typeof LOCAL) => run(process.execPath, ["dist/main.js"], env);

// What it logged as errors: nothing but log lines, each of which can be read.
const logged = (stderr: string) =>
  stderr
    .split("\n")
    .filter(Boolean)
    .map((line) => (JSON.parse(line) as { message: string }).message);

describe("worker start-up", () => {
  beforeAll(() => {
    const build = run("pnpm", ["run", "build"]);
    expect(build.status, build.stderr).toBe(0);
  });

  it("reads the .env at the workspace root when started", () => {
    const manifest = fs.readFileSync(path.join(worker, "package.json"), "utf8");
    const { scripts }: { scripts: Readonly<Record<string, string>> } = JSON.parse(manifest);
    const file = /--env-file-if-exists=(\S+)/.exec(scripts.start)?.[1] ?? "";
    expect(path.resolve(worker, file)).toBe(path.resolve(worker, "../../.env"));
    expect(scripts.start).toMatch(/dist\/main\.js$/);
  });

  it("refuses to start without settings, naming what is wrong", () => {
    const result = start({});
    expect(result.status).toBe(1);
    expect(logged(result.stderr)).toEqual([
      expect.stringContaining("Invalid configuration:\n- APP_ENV: must be one of"),
    ]);
  });

  it("refuses a fake provider in production", () => {
    const result = start({ ...LOCAL, APP_ENV: "production", EMAIL_PROVIDER: "fake" });
    expect(result.status).toBe(1);
    expect(logged(result.stderr)).toEqual([
      expect.stringContaining("EMAIL_PROVIDER: the fake provider is not allowed"),
    ]);
  });

  // Gets past the settings check, and the built file loads all it needs. That it
  // runs against a database is tested in tests/integration.
  it("stops, saying why, when the database can't be reached", () => {
    const result = start({ ...LOCAL, DATABASE_URL: ABSENT_DATABASE });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("ECONNREFUSED");
    expect(result.stdout).not.toContain("is running");
  });
});
