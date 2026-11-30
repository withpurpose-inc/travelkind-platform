// Builds what the integration tests run, once before any of them: the start-up
// files and the web app. The test files run side by side, so none may rebuild a
// file another is running.
import { execFileSync } from "node:child_process";
import { repoRoot } from "./repo-files.mjs";

const BUILT = ["@travelkind/infra", "@travelkind/worker", "@travelkind/web"];

export default function build() {
  const filters = BUILT.flatMap((name) => ["--filter", name]);
  execFileSync("pnpm", [...filters, "run", "build"], { cwd: repoRoot, stdio: "pipe" });
}
