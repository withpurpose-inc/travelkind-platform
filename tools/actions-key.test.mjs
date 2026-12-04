// The Server Actions key an image is built with: what is accepted, and what the
// two commands hand on (docs/02, ADR-09).
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { checkKey, keyForBuild, markOf, requireKey } from "./actions-key.mjs";

const newKey = (bytes = 32) => randomBytes(bytes).toString("base64");
const KEY = newKey();

describe("a key", () => {
  it.each([16, 24, 32])("may be %i bytes in base64", (bytes) => {
    expect(() => checkKey(newKey(bytes))).not.toThrow();
  });

  it.each([
    ["too few bytes", newKey(15)],
    ["too many", newKey(33)],
    ["no base64", "x".repeat(43) + "!"],
    ["no padding", KEY.slice(0, -1)],
    ["a space inside", `${KEY.slice(0, 8)} ${KEY.slice(8)}`],
    ["nothing", ""],
  ])("is refused with %s, without being repeated", (_, key) => {
    // The whole message, so that nothing of the key can be in it.
    expect(() => checkKey(key)).toThrow(
      /^NEXT_SERVER_ACTIONS_ENCRYPTION_KEY must be 16, 24 or 32 random bytes in base64: openssl rand -base64 32$/,
    );
  });

  it.each([undefined, ""])("must be there where one is required: %j", (key) => {
    expect(() => requireKey(key)).toThrow("the same for every build");
    expect(requireKey(KEY)).toBe(KEY);
  });

  it("has a mark that changes with it, and holds nothing of it", () => {
    expect(markOf(KEY)).toMatch(/^[0-9a-f]{64}$/);
    expect(markOf(KEY)).toBe(markOf(KEY));
    expect(markOf(newKey())).not.toBe(markOf(KEY));
    expect(markOf(KEY)).not.toContain(Buffer.from(KEY, "base64").toString("hex"));
  });
});

describe("the key a build uses", () => {
  it("is the one given with its mark", () => {
    expect(keyForBuild({ key: KEY, mark: markOf(KEY) })).toBe(KEY);
  });

  it.each([undefined, ""])("is none when neither is given: %j", (nothing) => {
    expect(keyForBuild({ key: nothing, mark: nothing })).toBeUndefined();
  });

  it.each([
    ["a key without its mark", { key: KEY }, "is not the mark of the key"],
    ["another key's mark", { key: KEY, mark: markOf(newKey()) }, "is not the mark of the key"],
    ["a mark without its key", { mark: markOf(KEY) }, "without the actions_key secret"],
    ["a key that is no key", { key: "short", mark: markOf("short") }, "must be 16, 24 or 32"],
  ])("is refused with %s", (_, given, why) => {
    expect(() => keyForBuild(given)).toThrow(why);
  });
});

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "tk-actions-key-"));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

const tool = (name) => path.join(import.meta.dirname, name);

// Without any key of the machine's own.
const clean = () => {
  const env = { ...process.env };
  delete env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY;
  delete env.ACTIONS_MARK;
  return env;
};

const node = (args, env) =>
  spawnSync(process.execPath, args, { encoding: "utf8", env: { ...clean(), ...env } });

describe("the command that runs a build", () => {
  const secret = path.join(folder, "secret");
  fs.writeFileSync(secret, `${KEY}\n`);

  // A build that says which key it was given, and ends as asked.
  const build = (env, ending = 0) =>
    node(
      [
        tool("run-with-actions-key.mjs"),
        process.execPath,
        "-e",
        `console.log("built with", process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY); process.exit(${ending})`,
      ],
      env,
    );

  it("gives the build the key from the secret", () => {
    const run = build({ ACTIONS_KEY_FILE: secret, ACTIONS_MARK: markOf(KEY) });
    expect(run).toMatchObject({ status: 0, stdout: `built with ${KEY}\n` });
  });

  it("builds without one, and says what that means", () => {
    const run = build({ ACTIONS_KEY_FILE: path.join(folder, "none") });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("won't work on the next one");
    expect(run.stdout).toContain("built with undefined");
  });

  it("builds nothing when the mark is another key's, and doesn't repeat the key", () => {
    const run = build({ ACTIONS_KEY_FILE: secret, ACTIONS_MARK: "0".repeat(64) });
    expect(run.status).toBe(1);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("is not the mark of the key");
    expect(run.stderr).not.toContain(KEY);
  });

  it("ends as the build ends", () => {
    expect(build({ ACTIONS_KEY_FILE: path.join(folder, "none") }, 3).status).toBe(3);
  });

  it("fails when the build is stopped before it ends", () => {
    const script = "process.kill(process.pid, 'SIGKILL')";
    const run = node([tool("run-with-actions-key.mjs"), process.execPath, "-e", script], {
      ACTIONS_KEY_FILE: path.join(folder, "none"),
    });
    expect(run.status).toBe(1);
  });

  it("fails when the build can't be started", () => {
    const run = node([tool("run-with-actions-key.mjs"), "no-such-command"], {
      ACTIONS_KEY_FILE: path.join(folder, "none"),
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("ENOENT");
  });
});

describe("the command that builds the image", () => {
  // A stand-in for Docker, which says what it was asked and what it was given.
  const stand = path.join(folder, "bin");
  fs.mkdirSync(stand);
  fs.writeFileSync(
    path.join(stand, "docker"),
    [
      "#!/bin/sh",
      'echo "$@"',
      'echo "$NEXT_SERVER_ACTIONS_ENCRYPTION_KEY"',
      // Ends without a status of its own.
      '[ "$ENDING" = stop ] && kill -KILL $$',
      'exit "${ENDING:-0}"',
    ].join("\n"),
    { mode: 0o755 },
  );
  const image = (env, ...args) => node([tool("build-image.mjs"), ...args], { PATH: stand, ...env });

  it("hands Docker the key as a secret, its mark as an argument, and the rest", () => {
    const run = image({ NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: ` ${KEY} ` }, "--tag", "x", ".");
    expect(run.status).toBe(0);
    const [asked, given] = run.stdout.split("\n");
    expect(asked).toBe(
      `build --file ${path.join(import.meta.dirname, "../docker/Dockerfile")} ` +
        "--secret id=actions_key,env=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY " +
        `--build-arg ACTIONS_MARK=${markOf(KEY)} --tag x .`,
    );
    expect(given).toBe(KEY);
  });

  it("ends as Docker ends", () => {
    expect(image({ NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: KEY, ENDING: "4" }).status).toBe(4);
  });

  it.each([
    ["no key", {}, "the same for every build"],
    ["a key that is no key", { NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: "short" }, "must be 16, 24"],
  ])("runs nothing with %s", (_, env, why) => {
    const run = image(env, ".");
    expect(run).toMatchObject({ status: 1, stdout: "" });
    expect(run.stderr).toContain(why);
  });

  it("fails when Docker is stopped before it ends", () => {
    expect(image({ NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: KEY, ENDING: "stop" }).status).toBe(1);
  });

  it("fails, saying why, without Docker", () => {
    const run = image({ NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: KEY, PATH: folder }, ".");
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("ENOENT");
  });
});
