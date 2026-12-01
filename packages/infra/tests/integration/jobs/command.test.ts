// The release command itself, as a release runs it: built (before the tests
// start, by tools/integration-build.mjs), then run with Node.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../../tools/test-database";
import { QUEUES } from "../../../src/jobs/queues";
import { failsWithoutADatabase, releaseCommand } from "../release/release-command";

const setUp = releaseCommand("setup-jobs.js");

let server: TestDatabase;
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

  failsWithoutADatabase(setUp, () => server.url);
});
