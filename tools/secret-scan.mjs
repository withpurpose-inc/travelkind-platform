// Looks for secrets in everything the repository has committed, on every branch:
// `pnpm secrets:scan`. Needs Docker. What may be there is in .betterleaks.toml.
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { repoRoot } from "./repo-files.mjs";

// Betterleaks 1.10.1 (MIT), this exact image.
const SCANNER =
  "ghcr.io/betterleaks/betterleaks@sha256:f345c1ac502abc51ec334c3d815ad18a79fb1509555fc4496b2cb88e760681b3";
const SETTINGS = path.join(repoRoot, ".betterleaks.toml");

// What `docker` is asked to do. The scanner has no network, can only read, and
// shows nothing it finds in full: its output ends up in logs.
export function scanCommand(repository) {
  return [
    ...["run", "--rm", "--network", "none"],
    // As the owner of the files, which git insists on.
    ...["--user", `${process.getuid()}:${process.getgid()}`],
    ...["--volume", `${repository}:/repository:ro`],
    ...["--volume", `${SETTINGS}:/settings.toml:ro`],
    SCANNER,
    ...["git", "/repository", "--config", "/settings.toml"],
    // Every branch, and what was written while merging two of them.
    ...["--log-opts", "--all --diff-merges=first-parent"],
    // A comment in a file can't excuse it.
    "--ignore-gitleaks-allow",
    ...["--redact", "--verbose", "--no-banner", "--no-color"],
  ];
}

// `options` go to the process that runs the scan. Its exit status is 0 only if
// nothing was found.
export function scanForSecrets(repository, options = {}) {
  const asked = ["-C", repository, "rev-parse", "--is-shallow-repository"];
  if (execFileSync("git", asked, { encoding: "utf8" }).trim() !== "false") {
    throw new Error("This clone lacks older commits, so they can't be checked: fetch them all");
  }
  const asRun = { encoding: "utf8", ...options };
  const result = spawnSync("docker", scanCommand(repository), asRun);
  // It never started, so nothing else says what went wrong.
  if (result.error) throw result.error;
  return result;
}

if (process.argv[1] === import.meta.filename) {
  // The folder of the repository to look through, as `pnpm secrets:scan` names it.
  const repository = path.resolve(process.argv[2]);
  const { status } = scanForSecrets(repository, { stdio: "inherit" });
  process.exitCode = status === 0 ? 0 : 1;
}
