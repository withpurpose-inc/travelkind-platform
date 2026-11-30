// The whole app as compose.yaml runs it, under a project name of its own, so that
// nothing of a developer's is touched. For tests of the built image.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";

const root = path.resolve(import.meta.dirname, "..");
const runCommand = promisify(execFile);
// Enough for the log of an image being built.
const OUTPUT_BYTES = 64 * 1024 * 1024;
// Keeps a developer's own stack and image apart. Port 0 lets Docker choose one.
const APART = {
  APP_IMAGE: "travelkind-app:test",
  WEB_PORT: "0",
  POSTGRES_PORT: "0",
  MAILPIT_SMTP_PORT: "0",
  MAILPIT_WEB_PORT: "0",
};

type Options = Readonly<{
  // Further settings compose.yaml reads.
  settings?: Readonly<Record<string, string>>;
  // Files laid over compose.yaml, from the repository's root.
  overlays?: ReadonlyArray<string>;
}>;

export function composeStack({ settings, overlays = [] }: Options = {}) {
  const project = `tk_stack_${randomBytes(6).toString("hex")}`;
  const files = ["compose.yaml", ...overlays].flatMap((file) => ["--file", file]);
  const compose = (...args: string[]) =>
    runCommand(
      "docker",
      ["compose", ...files, "--project-name", project, "--profile", "app", ...args],
      { cwd: root, env: { ...process.env, ...APART, ...settings }, maxBuffer: OUTPUT_BYTES },
    );
  return {
    compose,
    up: () => compose("up", "--detach", "--build", "--wait"),
    // Containers, network and data: all of this project's, and nothing else.
    down: () => compose("down", "--volumes", "--remove-orphans"),
    // Where a service's port can be reached from this machine.
    address: async (service: string, port: number) =>
      (await compose("port", service, String(port))).stdout.trim(),
    // Runs a command in a new container of the service, removed afterwards.
    run: (service: string, ...command: string[]) =>
      compose("run", "--rm", "--no-deps", service, ...command),
    // Starts one more container of a service, with settings of its own, and
    // leaves it running.
    start: async (service: string, port: number, extra: Readonly<Record<string, string>>) => {
      const env = Object.entries(extra).flatMap(([name, value]) => ["--env", `${name}=${value}`]);
      const publish = ["--publish", `127.0.0.1:0:${port}`];
      const { stdout } = await compose("run", "--detach", "--no-deps", ...publish, ...env, service);
      const id = stdout.trim();
      const docker = async (...args: string[]) => (await runCommand("docker", args)).stdout.trim();
      return {
        address: await docker("port", id, String(port)),
        // Asks it to stop, giving it the time compose.yaml does, and answers with
        // how it ended.
        stop: async () => {
          await docker("stop", id);
          return Number(await docker("inspect", "--format", "{{.State.ExitCode}}", id));
        },
      };
    },
    // Runs a command in the service's running container.
    exec: (service: string, ...command: string[]) =>
      compose("exec", "--no-TTY", service, ...command),
    logs: async (service: string) =>
      (await compose("logs", "--no-log-prefix", "--no-color", service)).stdout,
  };
}
