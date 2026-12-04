// What Docker itself finds wrong with the image's definition. Needs Docker.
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
