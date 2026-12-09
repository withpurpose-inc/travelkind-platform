// The security headers and the origin check on the built web app, as it runs.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exampleEnv } from "../../../../tools/example-env";
import { startWebServer } from "../../../../tools/web-server";

const REPORTS = "https://errors.example.test";
const DSN = "https://key@errors.example.test/1";

type Server = Awaited<ReturnType<typeof startWebServer>>;
let plain: Server;
let reporting: Server;

beforeAll(async () => {
  [plain, reporting] = await Promise.all(
    ["", DSN].map((SENTRY_DSN) => startWebServer({ ...exampleEnv(), SENTRY_DSN })),
  );
});
afterAll(async () => {
  await Promise.all([plain?.stop(), reporting?.stop()]);
});

const headersOf = (answer: Response) => ({
  policy: answer.headers.get("Content-Security-Policy"),
  transport: answer.headers.get("Strict-Transport-Security"),
  types: answer.headers.get("X-Content-Type-Options"),
  software: answer.headers.get("X-Powered-By"),
});

const SECURED = {
  policy: expect.stringContaining("frame-ancestors 'none'"),
  transport: "max-age=63072000",
  types: "nosniff",
  // What the app is built with is nobody's business.
  software: null,
};

// One of the files the home page loads.
async function asset(url: string) {
  const page = await (await fetch(url)).text();
  return /\/_next\/static\/[^"\\]+\.js/.exec(page)?.[0] ?? "no script found";
}

describe("the running web app's answers", () => {
  it.each([
    ["a page", "/", 200],
    ["a page deeper in", "/placements", 200],
    ["an address with nothing at it", "/nothing-here", 404],
    ["a public file", "/brand/travelkind-main-logo.png", 200],
    ["a route", "/api/error-reporting", 204],
  ])("are secured: %s", async (_, path, status) => {
    const answer = await fetch(`${plain.url}${path}`);
    expect(answer.status).toBe(status);
    expect(headersOf(answer)).toEqual(SECURED);
  });

  it("are secured: a script", async () => {
    const answer = await fetch(`${plain.url}${await asset(plain.url)}`);
    expect(answer.status).toBe(200);
    expect(headersOf(answer)).toEqual(SECURED);
  });

  it("let reports go to the server the settings name, and only then", async () => {
    const without = (await fetch(plain.url)).headers.get("Content-Security-Policy");
    expect(without).not.toContain(REPORTS);
    const named = (await fetch(reporting.url)).headers.get("Content-Security-Policy");
    expect(named).toContain(`connect-src 'self' ${REPORTS} `);
    expect(named).not.toContain("key@");
  });

  it("let a page send images to the storage the settings name, and show them from it", async () => {
    const policy = (await fetch(plain.url)).headers.get("Content-Security-Policy");
    expect(policy).toContain(`connect-src 'self' ${exampleEnv().STORAGE_ENDPOINT};`);
    expect(policy).toContain(`img-src 'self' ${exampleEnv().STORAGE_ENDPOINT};`);
  });
});

describe("the running web app's door", () => {
  const post = (path: string, headers: Record<string, string> = {}) =>
    fetch(`${plain.url}${path}`, { method: "POST", headers });

  it.each(["/contact", "/api/error-reporting"])(
    "turns away a change to %s from another site, securely",
    async (path) => {
      const answer = await post(path, { Origin: "https://evil.example.test" });
      expect(answer.status).toBe(403);
      expect(await answer.text()).toBe("");
      expect(headersOf(answer)).toEqual(SECURED);
    },
  );

  it("lets the app's own pages send theirs", async () => {
    const answer = await post("/api/error-reporting", { Origin: plain.url });
    // The route takes no such request: the door let it through to say so.
    expect(answer.status).toBe(405);
  });

  it("lets the job scheduler in, which names no origin", async () => {
    // The settings ask for a worker, so the route is as good as absent.
    expect((await post("/api/jobs/run")).status).toBe(404);
  });
});
