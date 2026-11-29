// Guards what the format check covers. Narrowing the command or over-broad
// ignoring would make `format:check` pass without looking at the code.
import path from "node:path";
import { getFileInfo, getSupportInfo } from "prettier";
import { describe, expect, it } from "vitest";
import { listFiles, readJson, repoRoot as repo } from "./repo-files.mjs";

const ignorePath = [".gitignore", ".prettierignore"].map((file) => path.join(repo, file));
// Files another tool writes, in its own style.
const OWNED_ELSEWHERE = ["apps/web/AGENTS.md", "pnpm-lock.yaml", "pnpm-workspace.yaml"];
// drizzle-kit writes everything here, a new file for each migration.
const MIGRATIONS = "packages/db/drizzle/";

const info = (file) => getFileInfo(path.join(repo, file), { ignorePath });

// Every repository file of a kind Prettier says it can format.
async function formattableFiles() {
  const { languages } = await getSupportInfo();
  const names = new Set(languages.flatMap((language) => language.filenames ?? []));
  const extensions = languages.flatMap((language) => language.extensions ?? []);
  return listFiles(repo).filter(
    (file) => names.has(path.basename(file)) || extensions.some((end) => file.endsWith(end)),
  );
}

describe("format check coverage", () => {
  it("checks the whole repository", () => {
    const { scripts } = readJson(repo, "package.json");
    expect(scripts["format:check"]).toBe("prettier --check .");
  });

  it("skips only the files another tool owns", async () => {
    const files = await formattableFiles();
    const results = await Promise.all(files.map(async (file) => [file, await info(file)]));
    const ignored = results.filter(([, result]) => result.ignored).map(([file]) => file);
    expect(ignored.filter((file) => !file.startsWith(MIGRATIONS)).sort()).toEqual(OWNED_ELSEWHERE);
  });

  it.each([
    "apps/web/next-env.d.ts",
    "apps/web/.next/types/routes.d.ts",
    "packages/db/drizzle/meta/_journal.json",
  ])("skips the generated file %s", async (file) => {
    await expect(info(file)).resolves.toMatchObject({ ignored: true });
  });
});
