// Builds the worker as it is deployed and starts it.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { exampleEnv } from "../../../tools/example-env";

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
    expect(result.stderr).toContain("Invalid configuration:\n- APP_ENV: must be one of");
    expect(result.stderr).not.toContain("not built yet");
  });

  it("refuses a fake provider in production", () => {
    const result = start({ ...LOCAL, APP_ENV: "production" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("JOBS_PROVIDER: the fake provider is not allowed");
  });

  it("gets past the check with valid settings", () => {
    const result = start(LOCAL);
    expect(result.stderr).toContain("The job worker is not built yet.");
    expect(result.status).toBe(1);
  });
});
