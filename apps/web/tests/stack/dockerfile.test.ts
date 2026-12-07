// What Docker itself makes of the image's definition, and of the list of what it
// is not built from. Needs Docker.
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { docker } from "../../../../tools/docker";
import { repoRoot } from "../../../../tools/repo-files.mjs";

describe("the image's definition", () => {
  // A warning on every build soon hides the one that matters.
  it("passes Docker's build checks", async () => {
    const file = path.join(repoRoot, "docker/Dockerfile");
    const checked = docker("build", "--check", "--file", file, repoRoot);
    await expect(checked).resolves.toContain("no warnings found");
  });
});

// Which of the files a build is given, from a folder holding them all beside the
// repository's .dockerignore.
async function given(files: ReadonlyArray<string>) {
  const folder = await mkdtemp(path.join(tmpdir(), "tk-context-"));
  try {
    const context = path.join(folder, "context");
    for (const file of files) {
      await mkdir(path.dirname(path.join(context, file)), { recursive: true });
      await writeFile(path.join(context, file), "made up");
    }
    await copyFile(path.join(repoRoot, ".dockerignore"), path.join(context, ".dockerignore"));
    const definition = path.join(folder, "Dockerfile");
    await writeFile(definition, "FROM scratch\nCOPY . /\n");
    const copied = path.join(folder, "copied");
    await docker("build", "--file", definition, "--output", `type=local,dest=${copied}`, context);
    return files.filter((file) => existsSync(path.join(copied, file)));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

describe("what the image is built from", () => {
  const WANTED = ["package.json", ".env.example", "apps/web/src/page.tsx"];
  // What a developer's folder may hold, secrets and test reports among it.
  const UNWANTED = [
    ".env",
    "apps/web/.env.local",
    "key.pem",
    "test-results/trace.zip",
    "apps/web/test-results/trace.zip",
    "playwright-report/index.html",
    "apps/web/playwright-report/index.html",
    "apps/web/tests/page.test.ts",
    "packages/db/node_modules/pg/index.js",
  ];

  it("is the code, and no secret, report or test", async () => {
    expect(await given([...WANTED, ...UNWANTED])).toEqual(WANTED);
  });
});
