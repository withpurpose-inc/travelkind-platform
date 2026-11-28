// Checks the shared ESLint rules through the real config files.
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";
import { format, resolveConfig } from "prettier";
import { repoRoot as repo } from "./repo-files.mjs";

const web = path.join(repo, "apps/web");
const lines = (count) =>
  Array.from({ length: count }, (_, i) => `export const v${i} = ${i};`).join("\n") + "\n";

async function ruleIds(cwd, file, code) {
  const eslint = new ESLint({ cwd });
  const [result] = await eslint.lintText(code, { filePath: path.join(cwd, file) });
  return result.messages.map((message) => message.ruleId);
}

for (const [name, cwd, file] of [
  ["packages", repo, "packages/core/src/example.ts"],
  ["web app", web, "src/example.ts"],
]) {
  describe(`lint rules in the ${name}`, () => {
    // Without this, a moved folder would be linted with a parent config and still pass.
    it("lints with its own config file", async () => {
      expect(await new ESLint({ cwd }).findConfigFile()).toBe(path.join(cwd, "eslint.config.mjs"));
    });

    it("rejects any", async () => {
      const found = await ruleIds(cwd, file, "export const a: any = 1;\n");
      expect(found).toContain("@typescript-eslint/no-explicit-any");
    });

    it("rejects a file of 301 lines", async () => {
      expect(await ruleIds(cwd, file, lines(301))).toContain("max-lines");
    });

    it("accepts what Prettier prints for a long indexed chain", async () => {
      const filePath = path.join(cwd, file);
      const source = `export const pick = (text: string, position: number): string =>
        text.trim().split("a long separator that forces this chain onto several lines")[position].toLowerCase();`;
      const printed = await format(source, {
        ...(await resolveConfig(filePath)),
        filepath: filePath,
      });
      // The shape that used to clash: a line that starts with an index.
      expect(printed).toMatch(/^\s*\[position\]/m);
      expect(await ruleIds(cwd, file, printed)).toEqual([]);
    });

    it("accepts unknown and a file of 300 lines", async () => {
      expect(await ruleIds(cwd, file, "export const a: unknown = 1;\n")).toEqual([]);
      expect(await ruleIds(cwd, file, lines(300))).toEqual([]);
    });
  });
}
