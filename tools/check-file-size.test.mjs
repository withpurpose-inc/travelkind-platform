import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { countLines, findOversized } from "./check-file-size.mjs";

const script = path.join(import.meta.dirname, "check-file-size.mjs");
const lines = (count) => "a {}\n".repeat(count);
let root;

function write(file, content) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

const run = () => spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8" });

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tk-size-"));
  execFileSync("git", ["init", "-q"], { cwd: root });
  write(".gitignore", "ignored/\n");
  write("fits.css", lines(300));
  write("ignored/long.css", lines(301));
  write("db/drizzle/0001.sql", lines(301));
  write("long.ts", lines(301));
});

afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe("file size check", () => {
  it("counts lines with or without a final newline", () => {
    expect(countLines("")).toBe(0);
    expect(countLines("a\nb")).toBe(2);
    expect(countLines("a\nb\n")).toBe(2);
  });

  it("passes at the limit and skips ignored, generated and ESLint files", () => {
    expect(findOversized(root)).toEqual([]);
    expect(run().status).toBe(0);
  });

  it("fails on a file one line over the limit", () => {
    write("styles/long.css", lines(301));
    expect(findOversized(root)).toEqual([{ file: "styles/long.css", lines: 301 }]);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("styles/long.css: 301 lines");
  });
});
