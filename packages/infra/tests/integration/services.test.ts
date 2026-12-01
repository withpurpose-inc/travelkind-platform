// The wired services: what an app is given (docs/02 §2).
import { BRAND_NAME, signInSeconds, type Role } from "@travelkind/core";
import { createAuthIdentityRepository, createDatabase, createUserRepository } from "@travelkind/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ABSENT_DATABASE } from "../../../../tools/failing-database";
import { createTestApp, TRIGGER_SECRET } from "../../../../tools/test-app";
import { otherConnections, query } from "../../../../tools/test-database";
import { createServices, loadConfig, type Services } from "../../src";
import { cookiesOf, keep } from "../contracts/auth-provider/subject";

const PATIENCE = { timeout: 10_000, interval: 100 };

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services | undefined;
const report = vi.fn<(error: Error) => void>();

beforeEach(async () => {
  report.mockClear();
  app = await createTestApp();
});
afterEach(async () => {
  try {
    await services?.close();
  } finally {
    await app.drop();
  }
});

type AfterResponse = Parameters<typeof createServices>[1]["afterResponse"];

const start = (settings: Readonly<Record<string, string>> = {}, afterResponse?: AfterResponse) => {
  const config = loadConfig({ ...app.env, ...settings });
  return (services = createServices(config, { report, afterResponse }));
};

const TRIGGER = { JOBS_MODE: "trigger", JOB_TRIGGER_SECRET: TRIGGER_SECRET };

describe("the services in worker job mode", () => {
  it("run a worker that sends what is queued", async () => {
    const open = start();
    const worker = await open.startWorker();
    await open.queueTestEmail(app.recipient);
    await vi.waitFor(async () => {
      expect(await app.statuses()).toEqual([{ status: "sent" }]);
    }, PATIENCE);
    await worker.stop();
    expect(report).not.toHaveBeenCalled();
  });

  it("have no trigger, and run nothing after a change", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    await expect(open.runJobsOnRequest(`Bearer ${TRIGGER_SECRET}`)).resolves.toBe("absent");
    await open.runJobsSoon();
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
  });

  it("queue a test email to any address when the email provider is the fake", async () => {
    // Nothing is really sent, so there is no list to hold an address back.
    const open = start({ EMAIL_PROVIDER: "fake" });
    await open.queueTestEmail("someone@elsewhere.test");
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
  });
});

// Links the provider's account to a user of the app who holds the role.
async function linkUser(provider: string, subject: string, role: Role) {
  const database = createDatabase({ url: app.url, poolSize: 1 });
  const users = createUserRepository();
  try {
    await database.transaction.run(async (context) => {
      const user = await users.add(context, { email: app.recipient });
      const userId = String(user?.id);
      await users.grantRole(context, userId, role);
      await createAuthIdentityRepository().link(context, { userId, provider, subject });
    });
  } finally {
    await database.close();
  }
}

// A new sign-in of an account: the cookies it set, and what the browser holds.
async function signInFor(open: Services, linked: boolean) {
  const subject = await open.auth.addAccount(app.recipient);
  if (linked) await linkUser(open.auth.name, subject, "admin");
  const code = await open.auth.newCode(app.recipient);
  const attempt = await open.auth.signIn(app.recipient, String(code));
  const cookies = cookiesOf(attempt);
  const held = keep({}, cookies);
  await expect(open.auth.session(held)).resolves.toMatchObject({ subject, email: app.recipient });
  return { cookies, held };
}

const WHO = [
  ["an account linked to an Admin", true, signInSeconds(["admin"])],
  ["an account linked to nobody", false, signInSeconds([])],
] as const;

describe("signing in through the services", () => {
  it.each(WHO)("is Better Auth's, and lasts as long as %s may", async (_, linked, seconds) => {
    const open = start();
    expect(open.auth.name).toBe("better-auth");
    await signInFor(open, linked);
    const rows = await query(
      app.url,
      `SELECT round(extract(epoch FROM expires_at - created_at))::int AS seconds
       FROM auth_session`,
    );
    expect(rows).toEqual([{ seconds }]);
  });

  it.each(WHO)("is the fake's when asked, with %s", async (_, linked, seconds) => {
    const open = start({ AUTH_PROVIDER: "fake" });
    expect(open.auth.name).toBe("fake");
    const { cookies } = await signInFor(open, linked);
    expect(cookies).toMatchObject([{ maxAgeSeconds: seconds }]);
    expect(await query(app.url, "SELECT * FROM auth_session")).toEqual([]);
  });
});

describe("what the services say of the app", () => {
  it("is where people reach it, and how a request says who sent it", () => {
    const open = start({ APP_URL: "https://app.example.test", CLIENT_ADDRESS_HEADER: "X-Real-IP" });
    expect(open.app).toEqual({
      url: "https://app.example.test",
      clientAddressHeader: "x-real-ip",
    });
  });
});

describe("the services' auth provider", () => {
  it("names the app to an authenticator, and keeps cookies as its address asks", async () => {
    const open = start({ APP_URL: "https://app.example.test" });
    const { cookies, held } = await signInFor(open, false);
    expect(cookies).toMatchObject([{ secure: true }]);
    const setUp = await open.auth.startSecondStep(held);
    expect(new URL(String(setUp?.setupUri)).searchParams.get("issuer")).toBe(BRAND_NAME);
  });
});

describe("the services in trigger job mode", () => {
  it("refuse to start a worker", async () => {
    await expect(start(TRIGGER).startWorker()).rejects.toThrow("only in worker mode");
  });

  it("report a message that could not be delivered", async () => {
    // Nothing listens on port 1.
    const open = start({ ...TRIGGER, SMTP_PORT: "1" });
    await open.queueTestEmail(app.recipient);
    // Its last attempt.
    await query(app.url, "UPDATE pgboss.job SET retry_limit = 0");
    await open.runJobsSoon();
    expect(await app.statuses()).toEqual([{ status: "failed" }]);
    expect(report).toHaveBeenCalledOnce();
  });

  it("send what is queued when asked after a change", async () => {
    const open = start(TRIGGER);
    await open.queueTestEmail(app.recipient);
    await open.runJobsSoon();
    expect(await app.statuses()).toEqual([{ status: "sent" }]);
  });
});

describe("the health checks", () => {
  it("find the app up, and a message that has waited", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    await expect(open.health.isUp()).resolves.toBe(true);
    await expect(open.health.isDelivering()).resolves.toBe(true);
    await query(app.url, "UPDATE notification SET created_at = now() - interval '1 day'");
    await expect(open.health.isDelivering()).resolves.toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it("report why the database can't be asked", async () => {
    const open = start({ DATABASE_URL: ABSENT_DATABASE });
    await expect(open.health.isUp()).resolves.toBe(false);
    expect(report.mock.calls[0][0]).toMatchObject({ cause: { code: "ECONNREFUSED" } });
  });
});

describe("a connection the database drops", () => {
  it("is reported, whichever of the app's pools held it", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    await open.health.isUp();
    await query(
      app.url,
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE datname = current_database() AND pid <> pg_backend_pid()
         AND application_name NOT LIKE 'pgboss%'`,
    );
    await vi.waitFor(() => expect(report).toHaveBeenCalledTimes(2), PATIENCE);
    for (const [error] of report.mock.calls) {
      expect(error.message).toBe("Database connection lost");
      expect(String(error.cause)).toMatch(/terminat/i);
    }
  });
});

describe("registering through the services", () => {
  const register = (open: Services) =>
    open.account.register({ email: app.recipient, role: "volunteer" }, "203.0.113.7");

  it("leaves the code's job for once the request is answered", async () => {
    const later: (() => Promise<void>)[] = [];
    const open = start(TRIGGER, (work) => void later.push(work));
    await expect(register(open)).resolves.toEqual({ outcome: "sent" });
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
    expect(later).toHaveLength(1);
    await later[0]();
    expect(await app.statuses()).toEqual([{ status: "sent" }]);
  });

  it("runs the job without being waited for, when nothing says when", async () => {
    await register(start(TRIGGER));
    await vi.waitFor(async () => {
      expect(await app.statuses()).toEqual([{ status: "sent" }]);
    }, PATIENCE);
    expect(report).not.toHaveBeenCalled();
  });

  it("reports a run that fails, and still answers", async () => {
    const open = start(TRIGGER);
    // A job can be saved, and then not be taken up.
    await query(
      app.url,
      `CREATE FUNCTION refuse_taking() RETURNS trigger LANGUAGE plpgsql
         AS $$ BEGIN RAISE EXCEPTION 'no job is taken'; END $$;
       CREATE TRIGGER none_taken BEFORE UPDATE ON pgboss.job
         FOR EACH ROW EXECUTE FUNCTION refuse_taking();`,
    );
    await expect(register(open)).resolves.toEqual({ outcome: "sent" });
    await vi.waitFor(() => expect(report).toHaveBeenCalled(), PATIENCE);
    expect(await app.statuses()).toEqual([{ status: "queued" }]);
  });

  it("signs in with the code, and reads who the request is from", async () => {
    const open = start({ AUTH_PROVIDER: "fake" });
    await register(open);
    const code = await open.auth.newCode(app.recipient);
    const form = { email: app.recipient, code: String(code), role: "volunteer" };
    const confirmed = await open.account.confirmCode(form, {}, "203.0.113.7");
    if (!("cookies" in confirmed)) throw new Error(confirmed.outcome);
    const sent = keep({}, confirmed.cookies);
    await expect(open.account.currentSession(sent)).resolves.toMatchObject({
      actor: { roles: ["volunteer"] },
    });
  });
});

describe("closing the services", () => {
  it("disconnects, and may be asked twice", async () => {
    const open = start();
    await open.queueTestEmail(app.recipient);
    // The health checks have a connection of their own.
    await open.health.isUp();
    await Promise.all([open.close(), open.close()]);
    await expect(open.queueTestEmail(app.recipient)).rejects.toThrow("calling end on the pool");
    await vi.waitFor(async () => {
      expect(await otherConnections(app.url)).toEqual([]);
    }, PATIENCE);
  });
});
