// Fails when the tables in the code differ from what the migrations create.
// It needs no database.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { repoRoot, unmeasured } from "./repo-files.mjs";

const NOTHING_TO_ADD = "No schema changes, nothing to migrate";
// Long enough for a slow machine; the tool must never be left waiting.
const TIME_LIMIT = 60_000;
export const GENERATOR = path.join(repoRoot, "packages/db/node_modules/drizzle-kit/bin.cjs");

// Returns why the migrations are out of date, or null when they are current.
export function findDrift(databasePackage) {
  const committed = path.join(databasePackage, "drizzle");
  if (!fs.existsSync(committed)) return "There are no migrations.";
  // Generated in a copy of the whole package, so that checking never changes the
  // repository, and the tool reads drizzle.config.ts as `pnpm db:generate`
  // does. The copy sits inside the package, where its libraries resolve.
  const cache = path.join(databasePackage, "node_modules/.cache");
  fs.mkdirSync(cache, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(cache, "drift-"));
  try {
    for (const entry of fs.readdirSync(databasePackage)) {
      if (entry === "node_modules") continue;
      const from = path.join(databasePackage, entry);
      fs.cpSync(from, path.join(scratch, entry), { recursive: true });
    }
    const run = spawnSync(process.execPath, [GENERATOR, "generate"], {
      cwd: scratch,
      encoding: "utf8",
      input: "",
      env: unmeasured(),
      timeout: TIME_LIMIT,
    });
    // Only a clear "nothing to do" passes. The exit code can't be trusted: the
    // tool also exits 0 when it fails to read the tables or needs an answer.
    if (run.stdout.includes(NOTHING_TO_ADD)) return null;
    return `The migrations do not match the tables:\n${run.stdout}${run.stderr}`;
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] === import.meta.filename) {
  // Another database package can be named, as the tests do.
  const drift = findDrift(process.argv[2] ?? path.join(repoRoot, "packages/db"));
  if (drift) {
    console.error(`${drift}\nRun \`pnpm db:generate\` and commit the result.`);
    process.exitCode = 1;
  }
}
