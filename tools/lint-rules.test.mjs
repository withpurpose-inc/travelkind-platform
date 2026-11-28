// Checks the shared ESLint rules through the real config files.
import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { ESLint } from "eslint";

const repo = path.resolve(import.meta.dirname, "..");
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
    it("rejects any", async () => {
      const found = await ruleIds(cwd, file, "export const a: any = 1;\n");
      assert.ok(found.includes("@typescript-eslint/no-explicit-any"));
    });

    it("rejects a file of 301 lines", async () => {
      assert.ok((await ruleIds(cwd, file, lines(301))).includes("max-lines"));
    });

    it("accepts unknown and a file of 300 lines", async () => {
      assert.deepEqual(await ruleIds(cwd, file, "export const a: unknown = 1;\n"), []);
      assert.deepEqual(await ruleIds(cwd, file, lines(300)), []);
    });
  });
}
