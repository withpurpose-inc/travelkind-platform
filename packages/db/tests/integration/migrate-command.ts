// The migration command exactly as a developer or a release runs it, against
// the database package or a changed copy of it.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const databasePackage = path.resolve(import.meta.dirname, "../..");

type Run = Readonly<{ status: number | null; output: string }>;

// With no `url`, the command is left to find the address itself.
export function runMigrate(url: string | undefined, folder = databasePackage): Promise<Run> {
  const child = spawn("pnpm", ["run", "migrate"], {
    cwd: folder,
    env: { ...process.env, DATABASE_URL: url },
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  return new Promise((resolve) => child.on("close", (status) => resolve({ status, output })));
}

// A copy of the package, at packages/db below a root of its own as in the
// repository. It sits inside the package, so that its libraries still resolve.
export function copyPackage() {
  const cache = path.join(databasePackage, "node_modules/.cache");
  fs.mkdirSync(cache, { recursive: true });
  const root = fs.mkdtempSync(path.join(cache, "migration-"));
  const folder = path.join(root, "packages/db");
  for (const entry of ["bin", "drizzle", "src", "package.json"]) {
    fs.cpSync(path.join(databasePackage, entry), path.join(folder, entry), { recursive: true });
  }
  return { root, folder, remove: () => fs.rmSync(root, { recursive: true, force: true }) };
}

// A copy whose first migration is `sql`.
export function copyWithMigration(tag: string, sql: string) {
  const copy = copyPackage();
  fs.writeFileSync(path.join(copy.folder, `drizzle/${tag}.sql`), sql);
  return copy;
}
