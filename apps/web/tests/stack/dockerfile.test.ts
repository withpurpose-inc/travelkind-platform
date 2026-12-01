// What Docker itself finds wrong with the image's definition. Needs Docker.
import { describe, expect, it } from "vitest";
import { docker } from "../../../../tools/docker";
import { repoRoot } from "../../../../tools/repo-files.mjs";

describe("the image's definition", () => {
  // A warning on every build soon hides the one that matters.
  it("passes Docker's build checks", async () => {
    await expect(docker("build", "--check", repoRoot)).resolves.toContain("no warnings found");
  });
});
