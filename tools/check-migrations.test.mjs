// The drift check must pass when migrations match the tables, and only then.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findDrift, GENERATOR } from "./check-migrations.mjs";
import { writeFixture } from "./fixture-files.mjs";
import { repoRoot as repo, unmeasured } from "./repo-files.mjs";

const database = path.join(repo, "packages/db");
// Inside the package, so the copied schema still finds its libraries.
const scratch = path.join(database, "node_modules/.drift-tests");
let copy;

const table = (columns) =>
  `import { pgTable, text } from "drizzle-orm/pg-core";\n` +
  `export const probe = pgTable("probe", { ${columns} });\n`;
const write = (file, content) => writeFixture(copy, file, content);
const migrations = () => fs.readdirSync(path.join(copy, "drizzle")).sort();

// Records the tables as they are now in a migration.
const generate = (cwd) =>
  spawnSync(process.execPath, [GENERATOR, "generate"], { cwd, env: unmeasured() }).status;

beforeEach(() => {
  fs.mkdirSync(scratch, { recursive: true });
  copy = fs.mkdtempSync(path.join(scratch, "db-"));
  for (const entry of ["src", "drizzle", "drizzle.config.ts"]) {
    fs.cpSync(path.join(database, entry), path.join(copy, entry), { recursive: true });
  }
});

afterEach(() => fs.rmSync(copy, { recursive: true, force: true }));

describe("migration drift", () => {
  it("is not reported for the committed tables and migrations", () => {
    expect(findDrift(database)).toBeNull();
    expect(findDrift(copy)).toBeNull();
  });

  it("is reported for a table with no migration, without changing anything", () => {
    const before = migrations();
    write("src/schema/probe.ts", table("name: text()"));
    expect(findDrift(copy)).toContain("do not match");
    expect(migrations()).toEqual(before);
  });

  it("is reported when the tool would have to ask about a rename", () => {
    write("src/schema/probe.ts", table("name: text()"));
    expect(generate(copy)).toBe(0);
    expect(findDrift(copy)).toBeNull();
    write("src/schema/probe.ts", table("title: text()"));
    expect(findDrift(copy)).not.toBeNull();
  });

  it("is reported, not passed, when the tables can't be read", () => {
    write("src/schema/probe.ts", "export const broken = (;\n");
    expect(findDrift(copy)).not.toBeNull();
  });

  it("looks for the tables where the Drizzle configuration says they are", () => {
    const config = fs.readFileSync(path.join(copy, "drizzle.config.ts"), "utf8");
    write("drizzle.config.ts", config.replace("./src/schema", "./tables"));
    write("tables/probe.ts", table("name: text()"));
    expect(findDrift(copy)).toContain("do not match");
  });

  it("is reported when the migrations are missing", () => {
    fs.rmSync(path.join(copy, "drizzle"), { recursive: true });
    expect(findDrift(copy)).not.toBeNull();
  });
});

describe("the db:check command", () => {
  // The command as `pnpm db:check` runs it, here pointed at a copy.
  const command = () => {
    const script = path.join(repo, "tools/check-migrations.mjs");
    return spawnSync(process.execPath, [script, copy], { encoding: "utf8" });
  };

  it("succeeds quietly when the migrations are current", () => {
    expect(command()).toMatchObject({ status: 0, stdout: "", stderr: "" });
  });

  it("fails and says what to run when they are not", () => {
    write("src/schema/probe.ts", table("name: text()"));
    const run = command();
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("probe");
    expect(run.stderr).toContain("Run `pnpm db:generate` and commit the result.");
  });
});
