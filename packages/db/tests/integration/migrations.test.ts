// The committed migrations build a database from nothing.
import fs from "node:fs";
import path from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import config from "../../drizzle.config";
import { createTestDatabase, query, type TestDatabase } from "../../../../tools/test-database";
import { copyPackage, copyWithMigration, databasePackage, runMigrate } from "./migrate-command";
import { silentServer } from "../../../../tools/failing-database";

// What the generator wrote, found where its configuration says. The migrate
// command has to apply exactly this.
const generated = readMigrationFiles({
  migrationsFolder: path.join(databasePackage, config.out ?? ""),
});
const journal: { entries: ReadonlyArray<{ tag: string }> } = JSON.parse(
  fs.readFileSync(path.join(databasePackage, config.out ?? "", "meta/_journal.json"), "utf8"),
);
const APPLIED = "SELECT hash FROM drizzle.__drizzle_migrations ORDER BY id";

// An empty database for each group of tests.
function emptyDatabase() {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createTestDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  return () => database.url;
}

describe("migrations", () => {
  const url = emptyDatabase();

  it("run on the PostgreSQL version that docker/compose.yaml pins", async () => {
    const compose = fs.readFileSync(
      path.join(databasePackage, "../../docker/compose.yaml"),
      "utf8",
    );
    const pinned = /image: (?:&\S+ )?postgres:(\d+)\./.exec(compose)?.[1];
    const [row] = await query<{ server_version: string }>(url(), "SHOW server_version");
    expect(row.server_version.split(".")[0]).toBe(pinned);
  });

  it("apply to an empty database, once each", async () => {
    const run = await runMigrate(url());
    expect(run.status, run.output).toBe(0);
    const first = await query(url(), APPLIED);
    expect(generated.length).toBeGreaterThan(0);
    expect(first).toEqual(generated.map(({ hash }) => ({ hash })));
    expect((await runMigrate(url())).status).toBe(0);
    expect(await query(url(), APPLIED)).toEqual(first);
  });

  it("say why when the database can't be reached", async () => {
    const missing = new URL(url());
    missing.pathname = "/tk_test_missing";
    const run = await runMigrate(missing.toString());
    expect(run.status).toBe(1);
    expect(run.output).toContain('database "tk_test_missing" does not exist');
  });

  it("give up on a server that never answers", async () => {
    const silent = await silentServer();
    const run = await runMigrate(silent.url);
    await silent.close();
    expect(run.status).toBe(1);
    expect(run.output).toMatch(/timeout/i);
  });

  it("say what to set when there is no address", async () => {
    // Empty, so that a developer's own .env can't supply one.
    const run = await runMigrate("");
    expect(run.status).toBe(1);
    expect(run.output).toContain("DATABASE_URL is not set");
  });
});

describe("the repository's .env", () => {
  const url = emptyDatabase();

  it("supplies the address when nothing else does", async () => {
    const copy = copyPackage();
    fs.writeFileSync(path.join(copy.root, ".env"), `DATABASE_URL=${url()}\n`);
    const run = await runMigrate(undefined, copy.folder);
    copy.remove();
    expect(run.status, run.output).toBe(0);
    expect(await query(url(), APPLIED)).toHaveLength(generated.length);
  });
});

describe("a migration the database refuses", () => {
  const url = emptyDatabase();

  it("is reported with its reason and leaves nothing half done", async () => {
    const broken = copyWithMigration(
      journal.entries[0].tag,
      "CREATE TABLE half (id int);--> statement-breakpoint\nCREATE TABLE oops (id int,);",
    );
    const run = await runMigrate(url(), broken.folder);
    broken.remove();
    expect(run.status).toBe(1);
    expect(run.output).toContain("syntax error");
    const tables = await query(url(), "SELECT to_regclass('public.half') AS half");
    expect(tables).toEqual([{ half: null }]);
  });
});

describe("migrations started together", () => {
  const url = emptyDatabase();

  it("take turns, so that each succeeds and the work is done once", async () => {
    // Slow enough that the runs overlap.
    const slow = copyWithMigration(
      journal.entries[0].tag,
      "SELECT pg_sleep(1);--> statement-breakpoint\nCREATE TABLE once (id int);",
    );
    const runs = await Promise.all([1, 2, 3].map(() => runMigrate(url(), slow.folder)));
    slow.remove();
    for (const run of runs) expect(run.status, run.output).toBe(0);
    expect(await query(url(), APPLIED)).toHaveLength(generated.length);
  });
});
