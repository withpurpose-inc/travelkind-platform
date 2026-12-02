// The built web app, running as a deployment runs it, for tests of what only the
// whole server shows. The integration run builds it first (integration-build.mjs).
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const web = path.resolve(import.meta.dirname, "../apps/web");
const next = path.join(web, "node_modules/next/dist/bin/next");
const START_MS = 30_000;

// A port nothing is using, as far as can be known before it is taken.
async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

export async function startWebServer(settings: Readonly<Record<string, string>>) {
  const port = await freePort();
  const child = spawn(process.execPath, [next, "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: web,
    env: { PATH: process.env.PATH, NODE_ENV: "production", ...settings },
  });
  let printed = "";
  child.stdout.on("data", (data) => (printed += data));
  child.stderr.on("data", (data) => (printed += data));
  const ended = once(child, "exit");
  const stop = async () => {
    child.kill("SIGKILL");
    await ended;
  };
  const url = `http://127.0.0.1:${port}`;
  const until = Date.now() + START_MS;
  while (child.exitCode === null && Date.now() < until) {
    if (await fetch(url).then(Boolean, () => false)) {
      // Everything the server has printed so far, errors included.
      return { url, stop, printed: () => printed };
    }
    await wait(100);
  }
  await stop();
  throw new Error(`The web server did not start:\n${printed}`);
}
