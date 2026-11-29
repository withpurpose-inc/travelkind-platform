// The release command itself, as a release runs it: built, then run with Node.
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../../tools/test-database";
import { QUEUES } from "../../../src/jobs/queues";

const run = promisify(execFile);
const infra = path.resolve(import.meta.dirname, "../../..");
const command = path.join(infra, "dist/setup-jobs.js");

const setUp = (url: string | undefined) =>
  run(process.execPath, [command], { env: { ...process.env, DATABASE_URL: url } });

let server: TestDatabase;
beforeAll(async () => {
  await run("pnpm", ["build"], { cwd: infra });
});
beforeEach(async () => {
  server = await createTestDatabase();
});
afterEach(() => server.drop());

const queues = async () => {
  const rows = await query<{ name: string }>(server.url, "SELECT name FROM pgboss.queue");
  return rows.map(({ name }) => name).sort();
};

describe("the job setup command", () => {
  it("sets up every queue of the app", async () => {
    const { stdout } = await setUp(server.url);
    expect(stdout).toContain("Job queues are ready.");
    expect(await queues()).toEqual(Object.keys(QUEUES).sort());
  });

  it("succeeds in both of two releases started at once", async () => {
    const outputs = await Promise.all([setUp(server.url), setUp(server.url)]);
    for (const { stdout } of outputs) expect(stdout).toContain("Job queues are ready.");
    expect(await queues()).toEqual(Object.keys(QUEUES).sort());
  });

  it("fails, saying why, without a database address", async () => {
    await expect(setUp(undefined)).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("DATABASE_URL is not set"),
    });
  });

  it("fails, saying why, when the database can't be reached", async () => {
    const missing = new URL(server.url);
    missing.pathname = "/tk_test_missing";
    await expect(setUp(missing.toString())).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("does not exist"),
    });
  });
});
