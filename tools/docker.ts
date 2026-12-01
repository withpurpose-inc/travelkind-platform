// Running Docker from tests of the built image.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export const runCommand = promisify(execFile);
// Enough for the log of an image being built.
export const OUTPUT_BYTES = 64 * 1024 * 1024;

// What one `docker` command printed.
export const docker = async (...args: string[]) =>
  (await runCommand("docker", args, { maxBuffer: OUTPUT_BYTES })).stdout.trim();

// What `docker run`, or `docker compose run`, takes to start a server with these
// settings that this machine alone reaches, on a port of Docker's choosing.
export function serverFlags(port: number, settings: Readonly<Record<string, string>>) {
  const env = Object.entries(settings).flatMap(([name, value]) => ["--env", `${name}=${value}`]);
  return ["--publish", `127.0.0.1:0:${port}`, ...env];
}
