// Releases built with one Server Actions key serve each other's forms (docs/02,
// ADR-09). A copy of the app, given a page with an action, is built as `pnpm
// image:build` builds it: twice with one key, then with another. Needs Docker.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { KEY_VARIABLE, markOf, MARK_VARIABLE, SECRET_ID } from "../../../../tools/actions-key.mjs";
import { docker, OUTPUT_BYTES, runCommand, serverFlags } from "../../../../tools/docker";
import { exampleEnv } from "../../../../tools/example-env";
import { listFiles, repoRoot } from "../../../../tools/repo-files.mjs";

const PAGE = "/actions-check";
const PATIENCE = { timeout: 60_000, interval: 500 };

const [ONE, TWO] = [0, 1].map(() => randomBytes(32).toString("base64"));
const BUILDS = [
  { name: "first", key: ONE },
  { name: "second", key: ONE },
  // The same files as the second: only the key differs.
  { name: "third", key: TWO, files: "second" },
] as const;

type Name = (typeof BUILDS)[number]["name"];

const project = `tk_actions_${randomBytes(6).toString("hex")}`;
const image = (name: Name) => `${project}:${name}`;
// The stage that runs the build, whose history keeps the build's arguments.
const buildStage = (name: Name) => `${image(name)}-build`;

const logs = new Map<Name, string>();
const servers = new Map<Name, string>();
const containers: string[] = [];
let copy: string | undefined;

// The files the image is built from, as they are now.
async function copyApp() {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), `${project}-`));
  for (const file of listFiles(repoRoot)) {
    const from = path.join(repoRoot, file);
    // Git still lists a file deleted here until the deletion is staged.
    if (existsSync(from)) await fs.cp(from, path.join(folder, file));
  }
  return folder;
}

async function writePage(copy: string, build: string) {
  const source = await fs.readFile(
    path.join(import.meta.dirname, "actions-check.page.tsx"),
    "utf8",
  );
  const folder = path.join(copy, "apps/web/src/app/actions-check");
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, "page.tsx"), source.replace("BUILD_NAME", build));
}

// As `pnpm image:build` does it, with what the build said.
async function buildImage(key: string, ...asked: string[]) {
  const command = [path.join(repoRoot, "tools/build-image.mjs"), "--progress=plain"];
  const built = await runCommand(process.execPath, [...command, ...asked], {
    env: { ...process.env, [KEY_VARIABLE]: key },
    maxBuffer: OUTPUT_BYTES,
  });
  return built.stdout + built.stderr;
}

// Starts the web server of a build, and waits until it serves the page.
async function serve(name: Name) {
  const flags = serverFlags(3000, { ...exampleEnv(), APP_ENV: "ci" });
  const id = await docker("run", "--detach", ...flags, image(name));
  containers.push(id);
  const address = `http://${await docker("port", id, "3000")}`;
  await vi.waitFor(
    async () => expect((await fetch(`${address}${PAGE}`)).status).toBe(200),
    PATIENCE,
  );
  servers.set(name, address);
}

// What a browser without scripts would send of a build's form.
async function formOf(name: Name) {
  const page = await (await fetch(`${servers.get(name)}${PAGE}`)).text();
  const sent = new FormData();
  for (const [input] of page.matchAll(/<input[^>]*name="\$ACTION[^>]*>/g)) {
    const field = /name="([^"]*)"/.exec(input)?.[1] ?? "";
    const value = /value="([^"]*)"/.exec(input)?.[1] ?? "";
    sent.append(field, value.replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
  }
  sent.append("word", "hello");
  return { page, sent };
}

async function submit(sent: FormData, to: Name) {
  const address = servers.get(to) ?? "";
  const answer = await fetch(`${address}${PAGE}`, {
    method: "POST",
    body: sent,
    headers: { origin: address },
    redirect: "manual",
  });
  return { status: answer.status, location: answer.headers.get("location") };
}

const ACCEPTED = { status: 303, location: expect.stringContaining(`${PAGE}/received-hello`) };

beforeAll(async () => {
  copy = await copyApp();
  for (const build of BUILDS) {
    await writePage(copy, "files" in build ? build.files : build.name);
    logs.set(build.name, await buildImage(build.key, "--tag", image(build.name), copy));
    // All of it kept from the build just made.
    await buildImage(build.key, "--target", "build", "--tag", buildStage(build.name), copy);
  }
  for (const { name } of BUILDS) await serve(name);
});

afterAll(async () => {
  if (containers.length > 0) await docker("rm", "--force", ...containers);
  const made = BUILDS.flatMap(({ name }) => [image(name), buildStage(name)]);
  await docker("image", "rm", "--force", ...made).catch(() => {});
  if (copy) await fs.rm(copy, { recursive: true, force: true });
});

describe("a form sent out by one release", () => {
  it("is accepted by the release that sent it", async () => {
    const { sent } = await formOf("first");
    expect(await submit(sent, "first")).toEqual(ACCEPTED);
  });

  it("is accepted by the next release, built with the same key", async () => {
    // Two releases, not one image twice.
    expect((await formOf("second")).page).toContain("<p>Build second</p>");
    const { page, sent } = await formOf("first");
    expect(page).toContain("<p>Build first</p>");
    expect(await submit(sent, "second")).toEqual(ACCEPTED);
  });

  it("is not accepted by a release built with another key", async () => {
    const { sent } = await formOf("first");
    const answer = await submit(sent, "third");
    expect(answer.status).not.toBe(ACCEPTED.status);
    expect(answer.location).toBeNull();
    // Its own forms are.
    expect(await submit((await formOf("third")).sent, "third")).toEqual(ACCEPTED);
  });
});

describe("the key", () => {
  // Docker kept the earlier steps, and ran the build again for the new key.
  it.each(BUILDS)("is the one the $name release was built with", async ({ name, key }) => {
    const manifest = "apps/web/.next/server/server-reference-manifest.json";
    const found = await docker("run", "--rm", image(name), "cat", manifest);
    expect(JSON.parse(found)).toMatchObject({ encryptionKey: key });
  });

  it.each(BUILDS)("is not in the history, settings or log of $name", async ({ name, key }) => {
    const history = (of: string) =>
      docker("history", "--no-trunc", "--format", "{{.CreatedBy}}", of);
    const built = await history(buildStage(name));
    // What the history does keep: the build, and the key's mark.
    expect(built).toContain("run-with-actions-key.mjs pnpm build");
    expect(built).toContain(markOf(key));
    const settings = await docker("image", "inspect", image(name), buildStage(name));
    for (const kept of [built, await history(image(name)), settings, logs.get(name) ?? ""]) {
      expect(kept).not.toContain(key);
    }
    expect(logs.get(name)).toContain("run-with-actions-key.mjs pnpm build");
  });

  it("stops the build when its mark is another's", async () => {
    // A mark no build has had, so that Docker has nothing kept for it.
    const another = markOf(randomBytes(32).toString("base64"));
    const wrong = ["--build-arg", `${MARK_VARIABLE}=${another}`];
    const secret = ["--secret", `id=${SECRET_ID},env=${KEY_VARIABLE}`];
    // No image to remove, should the build ever succeed.
    const asked = ["build", "--progress=plain", "--output=type=cacheonly", ...secret, ...wrong];
    const file = ["--file", path.join(String(copy), "docker/Dockerfile")];
    const built = runCommand("docker", [...asked, ...file, String(copy)], {
      env: { ...process.env, [KEY_VARIABLE]: ONE },
      maxBuffer: OUTPUT_BYTES,
    });
    await expect(built).rejects.toMatchObject({
      stderr: expect.stringContaining("is not the mark of the key"),
    });
    await expect(built).rejects.not.toMatchObject({ stderr: expect.stringContaining(ONE) });
  });
});
