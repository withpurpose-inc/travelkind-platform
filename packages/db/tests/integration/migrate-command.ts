// The migration command exactly as a developer or a release runs it, against
// the database package or a changed copy of it.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { databasePackage } from "./server";

export type Run = Readonly<{ status: number | null; output: string }>;

export function runMigrate(url: string, folder = databasePackage): Promise<Run> {
  const child = spawn("pnpm", ["run", "migrate"], {
    cwd: folder,
    env: { ...process.env, DATABASE_URL: url },
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  return new Promise((resolve) => child.on("close", (status) => resolve({ status, output })));
}

// A copy of the package whose first migration is `sql`. It sits inside the
// package, so that its libraries still resolve.
export function copyWithMigration(tag: string, sql: string) {
  const cache = path.join(databasePackage, "node_modules/.cache");
  fs.mkdirSync(cache, { recursive: true });
  const folder = fs.mkdtempSync(path.join(cache, "migration-"));
  for (const entry of ["bin", "drizzle", "src", "package.json"]) {
    fs.cpSync(path.join(databasePackage, entry), path.join(folder, entry), { recursive: true });
  }
  fs.writeFileSync(path.join(folder, `drizzle/${tag}.sql`), sql);
  return { folder, remove: () => fs.rmSync(folder, { recursive: true, force: true }) };
}
