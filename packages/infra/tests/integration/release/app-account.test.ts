// The release step that makes the app's database account (docs/02 §4), run as a
// release runs it. What the account may then do is tried in the stack test.
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp } from "../../../../../tools/test-app";
import { query } from "../../../../../tools/test-database";
import { failsWithoutADatabase } from "./release-command";

const COMMAND = path.resolve(import.meta.dirname, "../../../../db/bin/app-account.mjs");
// Made up. A server that already has the account keeps the password it has.
const PASSWORD = "made-up-password";

const command = (url: string | undefined, password = PASSWORD) =>
  promisify(execFile)(process.execPath, [COMMAND], {
    env: { ...process.env, DATABASE_URL: url, APP_DATABASE_PASSWORD: password },
  });

let app: Awaited<ReturnType<typeof createTestApp>>;

beforeEach(async () => {
  app = await createTestApp();
});
afterEach(async () => {
  await app.drop();
});

// Each right the account lacks, or holds, on each table of the app and its queue.
const rights = (held: boolean) =>
  query(
    app.url,
    `SELECT schemaname, tablename, needed FROM pg_tables
     CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) AS needed
     WHERE schemaname IN ('public', 'pgboss') AND EXISTS (
         SELECT FROM pg_roles WHERE rolname = 'travelkind_app')
       AND has_table_privilege('travelkind_app', format('%I.%I', schemaname, tablename), needed)
         = ${held}`,
  );

describe("the step that makes the app's account", () => {
  it("gives it the rows of every table, and says so without the password", async () => {
    const { stdout, stderr } = await command(app.url);
    expect(stdout).toBe("The app's database account is in place.\n");
    expect(stderr).not.toContain(PASSWORD);
    expect(await rights(false)).toEqual([]);
    expect((await rights(true)).length).toBeGreaterThan(8);
  });

  it("gives it the tables made since it last ran", async () => {
    await command(app.url);
    await query(app.url, "CREATE TABLE made_later (id serial)");
    expect(await rights(false)).not.toEqual([]);
    await command(app.url);
    expect(await rights(false)).toEqual([]);
    const [{ usable }] = await query<{ usable: boolean }>(
      app.url,
      "SELECT has_sequence_privilege('travelkind_app', 'made_later_id_seq', 'USAGE') AS usable",
    );
    expect(usable).toBe(true);
  });

  it("may be run by two releases at once", async () => {
    await Promise.all([command(app.url), command(app.url)]);
    expect(await rights(false)).toEqual([]);
  });

  it("does nothing, and says so, without a password", async () => {
    await expect(command(app.url, "")).resolves.toMatchObject({
      stdout: expect.stringContaining("no account is made"),
    });
    expect(await rights(true)).toEqual([]);
  });

  failsWithoutADatabase(command, () => app.url);
});
