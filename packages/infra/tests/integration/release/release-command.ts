// A release step run as a release runs it: the built command, with Node, given
// only the address of the database.
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";

const run = promisify(execFile);
const dist = path.resolve(import.meta.dirname, "../../../dist");

export const releaseCommand = (name: string) => (url: string | undefined) =>
  run(process.execPath, [path.join(dist, name)], {
    env: { ...process.env, DATABASE_URL: url },
  });

// What every such command does when it has no database to work on.
export function failsWithoutADatabase(
  command: ReturnType<typeof releaseCommand>,
  server: () => string,
) {
  it("fails, saying why, without a database address", async () => {
    await expect(command(undefined)).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("DATABASE_URL is not set"),
    });
  });

  it("fails, saying why, when the database can't be reached", async () => {
    const missing = new URL(server());
    missing.pathname = "/tk_test_missing";
    await expect(command(missing.toString())).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("does not exist"),
    });
  });
}
