// The whole app from its image, as compose.yaml runs it: the release step, then
// the web server and the worker (docs/07, M0). Needs Docker.
import { currentForms } from "@travelkind/core";
import { setTimeout as wait } from "node:timers/promises";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { composeStack } from "../../../../tools/stack";
import { describeTheAccount, signedInAsTheApp } from "./account";

// The stand-in for the error reporting service, and the address to report to.
const INGEST = "ingest:3999";
const REPORTS = `http://${INGEST}`;
const DSN = `http://key@${INGEST}/1`;
// The file store compose.yaml names, which pages show images from and send to.
const STORE = "http://seaweedfs:8333";
const RECIPIENT = "stack-test@example.test";
const FIRST_ADMIN = "first-admin@example.test";
const PATIENCE = { timeout: 60_000, interval: 500 };

const stack = composeStack({
  settings: { SENTRY_DSN: DSN },
  overlays: ["apps/web/tests/stack/compose.stand-ins.yaml"],
});

let web: string;

beforeAll(async () => {
  await stack.up();
  web = `http://${await stack.address("web", 3000)}`;
});
afterAll(async () => {
  await stack.down();
});

const status = async (path: string) => (await fetch(`${web}${path}`)).status;
const asTheApp = signedInAsTheApp(stack);

// How many times the worker has said that it is running.
const workerStarts = async () => (await stack.logs("worker")).split("is running").length - 1;

// Waits for the worker to say once more than before that it is running.
const workerRunningAgain = (before: number) =>
  vi.waitFor(async () => expect(await workerStarts()).toBeGreaterThan(before), PATIENCE);

type Container = Readonly<
  Record<"Service" | "State" | "Health" | "Labels", string> & { ExitCode: number }
>;

// The stack's own container of each service, without those started for one command.
async function containers() {
  const { stdout } = await stack.compose("ps", "--all", "--format", "json");
  const list = stdout.trim().split("\n");
  const own = list
    .map((line) => JSON.parse(line) as Container)
    .filter((each) => !each.Labels.includes("com.docker.compose.oneoff=True"));
  return new Map(own.map((each) => [each.Service, each]));
}

describe("the stack, started from nothing", () => {
  it("is released, and the app given its account, before it starts", async () => {
    const found = await containers();
    expect(found.get("release")).toMatchObject({ State: "exited", ExitCode: 0 });
    expect(found.get("web")).toMatchObject({ State: "running", Health: "healthy" });
    expect(found.get("worker")).toMatchObject({ State: "running" });
  });

  it("serves the home page and its files, with the security headers", async () => {
    const home = await fetch(web);
    expect(home.status).toBe(200);
    const policy = home.headers.get("Content-Security-Policy");
    expect(policy).toContain(`connect-src 'self' ${REPORTS} ${STORE};`);
    expect(policy).toContain(`img-src 'self' ${STORE};`);
    expect(home.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const page = await home.text();
    expect(page).toContain("A locally defined need.");
    for (const kind of ["js", "css", "woff2"]) {
      const file = new RegExp(`/_next/static/[^"\\\\]+\\.${kind}`).exec(page)?.[0];
      expect(file, kind).toBeDefined();
      expect(await status(file ?? ""), file).toBe(200);
    }
    expect(await status("/brand/travelkind-main-logo.png")).toBe(200);
  });

  it("tells the browser where to report errors, from the settings it was given", async () => {
    const answer = await fetch(`${web}/api/error-reporting`);
    expect(await answer.json()).toEqual({ dsn: DSN, environment: "ci" });
  });

  it("is healthy, and so is the sending of its messages", async () => {
    expect(await status("/api/health")).toBe(200);
    expect(await status("/api/health/jobs")).toBe(200);
  });

  it("sends a test email: queued by the command, delivered by the worker", async () => {
    await stack.run("worker", "node", "release/dist/send-test-email.js", RECIPIENT);
    const inbox = `http://${await stack.address("mailpit", 8025)}`;
    await vi.waitFor(async () => {
      const found = await fetch(`${inbox}/api/v1/search?query=to:${RECIPIENT}`);
      // The wording the release step published, marked as not yet TravelKind's.
      expect(await found.json()).toMatchObject({
        messages_count: 1,
        messages: [
          {
            Subject: "[Subject — TravelKind to supply: the operator's test email]",
            Snippet: expect.stringContaining("[Body — TravelKind to supply"),
          },
        ],
      });
    }, PATIENCE);
  });

  it("has the current form versions, which the app can read", async () => {
    const { stdout } = await asTheApp("SELECT key, version FROM field_set ORDER BY key, version");
    const current = currentForms().map(({ key, version }) => `${key}|${version}`);
    expect(stdout.trim().split("\n")).toEqual(current.sort());
  });

  it("makes the first Admin with the operator's command, and only the first", async () => {
    const made = await stack.run("worker", "node", "release/dist/first-admin.js", FIRST_ADMIN);
    expect(made.stdout).toContain("They are an Admin.");
    const held = `SELECT r.role FROM user_role r JOIN "user" u ON u.id = r.user_id WHERE u.email = '${FIRST_ADMIN}'`;
    expect((await asTheApp(held)).stdout.trim()).toBe("admin");
    const another = stack.run(
      "worker",
      "node",
      "release/dist/first-admin.js",
      "second@example.test",
    );
    await expect(another).rejects.toMatchObject({
      stdout: expect.stringContaining("there is an Admin already"),
    });
    const events = await asTheApp("SELECT action FROM audit_event WHERE action LIKE 'user.%'");
    expect(events.stdout.trim()).toBe("user.first_admin_made");
  });

  it("says that an Admin who has set up no second step has none to reset", async () => {
    const reset = stack.run("worker", "node", "release/dist/reset-second-step.js", FIRST_ADMIN);
    await expect(reset).rejects.toMatchObject({
      stdout: expect.stringContaining("they have no second step set up"),
    });
  });

  it("takes the fictional records, signed in as the app", async () => {
    const run = await stack.run("worker", "node", "release/dist/seed.js");
    expect(run.stdout).toContain("fictional records are in place");
    // Besides the first Admin, made above, who has nothing to do with them.
    const { stdout } = await asTheApp(
      `SELECT count(*) FROM "user" WHERE email <> '${FIRST_ADMIN}'`,
    );
    expect(stdout.trim()).toBe("3");
  });

  it("releases again without harm", async () => {
    const { stdout } = await stack.run("release", "sh", "release.sh");
    expect(stdout).toContain("The wording is in place (0 added).");
    expect(stdout).toContain("The forms are in place (new: none).");
    expect(stdout).toContain("Organisations are up to date (status changed: 0).");
  });
});

describeTheAccount(stack);

describe("the image", () => {
  it.each(["web", "worker"])("runs the %s as an ordinary user", async (service) => {
    expect((await stack.exec(service, "id", "--user")).stdout.trim()).toBe("1000");
  });

  it("holds no settings file and no tests", async () => {
    const { stdout } = await stack.exec(
      "web",
      "find",
      "/app",
      ...["(", "-name", ".env*", "-o", "-name", "tests", ")"],
      // Libraries ship their own. The app's packages, installed beside them, are
      // what matter.
      ...["(", "!", "-path", "*/node_modules/*", "-o", "-path", "*@travelkind*", ")"],
    );
    expect(stdout.trim()).toBe("");
  });

  it("holds no library that only a build needs", async () => {
    const installed = async (store: string) =>
      (await stack.exec("web", "ls", store)).stdout.split("\n");
    const libraries = [
      ...(await installed("/app/node_modules/.pnpm")),
      ...(await installed("/app/release/node_modules/.pnpm")),
    ];
    // Guards against listing the wrong folders and finding nothing.
    for (const needed of ["next@", "pg-boss@", "drizzle-orm@"]) {
      expect(
        libraries.some((name) => name.startsWith(needed)),
        needed,
      ).toBe(true);
    }
    const building = /^(drizzle-kit|typescript|vitest|esbuild|eslint|tailwindcss)@/;
    expect(libraries.filter((name) => building.test(name))).toEqual([]);
  });

  it("can't be changed by what runs in it", async () => {
    await expect(stack.exec("web", "touch", "apps/web/server.js")).rejects.toMatchObject({
      stderr: expect.stringContaining("Permission denied"),
    });
  });
});

describe("the web server in trigger job mode", () => {
  const SECRET = "a-secret-of-thirty-two-characters";
  const WAITING = "stack-trigger@example.test";
  const statusOfTheMessage = async () =>
    (
      await asTheApp(`SELECT status FROM notification WHERE recipient_email = '${WAITING}'`)
    ).stdout.trim();

  it("sends what is waiting when called, and finishes that before it stops", async () => {
    // With no worker, only the web server can send.
    await stack.compose("stop", "worker");
    const starts = await workerStarts();
    try {
      await stack.run("worker", "node", "release/dist/send-test-email.js", WAITING);
      const triggered = await stack.start("web", 3000, {
        JOBS_MODE: "trigger",
        JOB_TRIGGER_SECRET: SECRET,
        SMTP_HOST: "slow-mail",
        SMTP_PORT: "2525",
      });
      const url = `http://${triggered.address}`;
      await vi.waitFor(
        async () => expect((await fetch(`${url}/api/health`)).status).toBe(200),
        PATIENCE,
      );
      const call = (authorization: string) =>
        fetch(`${url}/api/jobs/run`, { method: "POST", headers: { Authorization: authorization } });
      expect((await call("Bearer a-guess")).status).toBe(401);
      expect(await statusOfTheMessage()).toBe("queued");
      const run = call(`Bearer ${SECRET}`);
      // The message is now with the mail server, which takes its time.
      await wait(2000);
      expect(await statusOfTheMessage()).toBe("queued");
      const [exitCode, answer] = await Promise.all([triggered.stop(), run]);
      expect(answer.status).toBe(204);
      expect(await statusOfTheMessage()).toBe("sent");
      expect([0, 143]).toContain(exitCode);
      // The stack's own web server, which was not asked to stop.
      expect((await containers()).get("web")).toMatchObject({ State: "running" });
    } finally {
      await stack.compose("start", "worker");
      await workerRunningAgain(starts);
    }
  });
});

describe("the running stack", () => {
  // Next.js announces itself in its own words as it starts.
  const OWN_WORDS = /^(\s*▲|\s*- |\s*✓)/;
  const unreadable = (log: string) =>
    log.split("\n").filter((line) => line && !line.startsWith("{") && !OWN_WORDS.test(line));

  it.each(["web", "worker"])("logs nothing from the %s but lines of JSON", async (service) => {
    expect(unreadable(await stack.logs(service))).toEqual([]);
  });

  it("notices a database that goes away, reports it, and recovers", async () => {
    const starts = await workerStarts();
    expect(await stack.logs("ingest")).not.toContain('"exception"');
    await stack.compose("stop", "postgres");
    expect(await status("/api/health")).toBe(503);
    await vi.waitFor(async () => {
      const received = await stack.logs("ingest");
      expect(received).toContain('"exception"');
      expect(received).not.toContain("travelkind_app:travelkind_app");
    }, PATIENCE);
    // A worker started now fails, and is started again until the database is back.
    await stack.compose("restart", "worker");
    await wait(3000);
    expect(await workerStarts()).toBe(starts);
    await stack.compose("start", "postgres");
    await vi.waitFor(async () => expect(await status("/api/health")).toBe(200), PATIENCE);
    await workerRunningAgain(starts);
    expect((await containers()).get("worker")).toMatchObject({ State: "running" });
  });

  it("stops when asked, well within the time it is given", async () => {
    // Gives the worker's connections time to come back.
    await wait(2000);
    const asked = Date.now();
    await stack.compose("stop", "web", "worker");
    expect(Date.now() - asked).toBeLessThan(20_000);
    const found = await containers();
    expect(found.get("worker")).toMatchObject({ State: "exited", ExitCode: 0 });
    // 143: ended by the signal, as Next.js leaves after finishing its requests.
    expect([0, 143]).toContain(found.get("web")?.ExitCode);
  });
});
