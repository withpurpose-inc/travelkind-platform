// The whole app as compose.yaml runs it, under a project name of its own, so that
// nothing of a developer's is touched. For tests of the built image.
import { randomBytes } from "node:crypto";
import { docker, OUTPUT_BYTES, runCommand, serverFlags } from "./docker";
import { repoRoot } from "./repo-files.mjs";

// Keeps a developer's own stack and image apart. Port 0 lets Docker choose one.
const APART = {
  APP_IMAGE: "travelkind-app:test",
  WEB_PORT: "0",
  POSTGRES_PORT: "0",
  MAILPIT_SMTP_PORT: "0",
  MAILPIT_WEB_PORT: "0",
  STORAGE_LOCAL_PORT: "0",
};

// The service's own container, never one that `start` or `run` added. Those are
// numbered -1, and Compose 2 picks them first unless a number is asked for.
const ITS_OWN = ["--index", "1"];

type Options = Readonly<{
  // Further settings compose.yaml reads.
  settings?: Readonly<Record<string, string>>;
  // Files laid over compose.yaml, from the repository's root.
  overlays?: ReadonlyArray<string>;
}>;

export function composeStack({ settings, overlays = [] }: Options = {}) {
  const project = `tk_stack_${randomBytes(6).toString("hex")}`;
  // As `pnpm compose` runs it: every path starts at the repository's root.
  const files = ["docker/compose.yaml", ...overlays].flatMap((file) => ["--file", file]);
  const compose = (...args: string[]) =>
    runCommand(
      "docker",
      [
        "compose",
        "--project-directory",
        ".",
        ...files,
        "--project-name",
        project,
        "--profile",
        "app",
        ...args,
      ],
      { cwd: repoRoot, env: { ...process.env, ...APART, ...settings }, maxBuffer: OUTPUT_BYTES },
    );
  return {
    compose,
    up: () => compose("up", "--detach", "--build", "--wait"),
    // Containers, network and data: all of this project's, and nothing else.
    down: () => compose("down", "--volumes", "--remove-orphans"),
    // Where a service's port can be reached from this machine.
    address: async (service: string, port: number) =>
      (await compose("port", ...ITS_OWN, service, String(port))).stdout.trim(),
    // Runs a command in a new container of the service, removed afterwards.
    run: (service: string, ...command: string[]) =>
      compose("run", "--rm", "--no-deps", service, ...command),
    // Starts one more container of a service, with settings of its own, and
    // leaves it running.
    start: async (service: string, port: number, extra: Readonly<Record<string, string>>) => {
      const flags = serverFlags(port, extra);
      const { stdout } = await compose("run", "--detach", "--no-deps", ...flags, service);
      const id = stdout.trim();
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
      compose("exec", ...ITS_OWN, "--no-TTY", service, ...command),
    logs: async (service: string) =>
      (await compose("logs", "--no-log-prefix", "--no-color", service)).stdout,
  };
}
