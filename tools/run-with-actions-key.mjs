// Runs a build command with the Server Actions key the image build was given, if
// any: `node tools/run-with-actions-key.mjs pnpm build`, in the Dockerfile.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { KEY_VARIABLE, keyForBuild, MARK_VARIABLE, SECRET_ID } from "./actions-key.mjs";

// Where Docker puts a build secret. A test names a file of its own.
const file = process.env.ACTIONS_KEY_FILE ?? `/run/secrets/${SECRET_ID}`;
const secret = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : undefined;
const key = keyForBuild({ key: secret, mark: process.env[MARK_VARIABLE] });
if (!key) {
  console.log("No Server Actions key given: this build's forms won't work on the next one.");
}
const [command, ...args] = process.argv.slice(2);
const env = key ? { ...process.env, [KEY_VARIABLE]: key } : process.env;
const { status, error } = spawnSync(command, args, { stdio: "inherit", env });
if (error) throw error;
process.exitCode = status ?? 1;
