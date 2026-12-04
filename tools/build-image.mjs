// Builds the app's image with the Server Actions key in the environment:
// `pnpm image:build`. What follows goes to `docker build`.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { KEY_VARIABLE, markOf, MARK_VARIABLE, requireKey, SECRET_ID } from "./actions-key.mjs";

const DOCKERFILE = path.join(import.meta.dirname, "../docker/Dockerfile");

const key = requireKey(process.env[KEY_VARIABLE]?.trim());
const args = [
  "build",
  ...["--file", DOCKERFILE],
  // The key as a secret, which the image's history doesn't keep.
  ...["--secret", `id=${SECRET_ID},env=${KEY_VARIABLE}`],
  ...["--build-arg", `${MARK_VARIABLE}=${markOf(key)}`],
  ...process.argv.slice(2),
];
const env = { ...process.env, [KEY_VARIABLE]: key };
const { status, error } = spawnSync("docker", args, { stdio: "inherit", env });
if (error) throw error;
process.exitCode = status ?? 1;
