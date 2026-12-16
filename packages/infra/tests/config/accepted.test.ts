// Settings the app starts with, and what the rest of the code is given.
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src";
import { problemsWith } from "./problems";
import { LOCAL, outsideProduction, PRODUCTION, without, type Settings } from "./settings";

describe("accepted settings", () => {
  it("gives a complete production configuration", () => {
    expect(loadConfig(PRODUCTION)).toEqual({
      appEnv: "production",
      app: { url: "https://app.example.test", clientAddressHeader: "x-real-ip" },
      auth: { provider: "better-auth", secret: PRODUCTION.AUTH_SECRET },
      database: { url: PRODUCTION.DATABASE_URL, poolSize: 20 },
      email: {
        provider: "smtp",
        from: "no-reply@example.test",
        host: "mail.example.test",
        port: 587,
        requireTls: true,
        credentials: { user: "mailer", password: "smtp-pass" },
      },
      storage: {
        provider: "r2",
        endpoint: "https://account.r2.example.test",
        region: "auto",
        accessKeyId: "storage-key-id",
        secretAccessKey: "storage-secret",
        privateBucket: "private-media",
        publicBucket: "public-media",
        publicBaseUrl: "https://media.example.test",
      },
      jobs: {
        mode: "trigger",
        triggerSecret: PRODUCTION.JOB_TRIGGER_SECRET,
        runSeconds: 45,
      },
      applications: { maxActive: 3 },
      errorReporting: { dsn: PRODUCTION.SENTRY_DSN },
    });
  });

  it("gives a minimal local configuration", () => {
    expect(loadConfig(LOCAL)).toEqual({
      appEnv: "local",
      app: { url: "http://localhost:3000", clientAddressHeader: "x-forwarded-for" },
      auth: { provider: "fake" },
      database: { url: LOCAL.DATABASE_URL, poolSize: 10 },
      email: { provider: "fake" },
      storage: undefined,
      jobs: { mode: "worker" },
      applications: { maxActive: undefined },
      errorReporting: {},
    });
  });

  it.each(["local", "ci", "staging"])("allows the fake email provider in %s", (APP_ENV) => {
    const { APP_URL, DATABASE_URL } = PRODUCTION;
    expect(problemsWith({ ...LOCAL, APP_ENV, APP_URL, DATABASE_URL })).toEqual([]);
  });

  it.each(["local", "ci", "staging"])("allows the fake auth provider in %s", (APP_ENV) => {
    const settings = { ...outsideProduction(APP_ENV), AUTH_PROVIDER: "fake" };
    expect(loadConfig(without(settings, "AUTH_SECRET")).auth).toEqual({ provider: "fake" });
  });

  it.each(["local", "ci"])("allows the example's secret in %s", (APP_ENV) => {
    const AUTH_SECRET = `local-only-${"x".repeat(32)}`;
    expect(problemsWith({ ...outsideProduction(APP_ENV), AUTH_SECRET })).toEqual([]);
  });

  it.each([
    ["http://localhost:3000", "http://localhost:3000"],
    ["http://127.0.0.1:8080/", "http://127.0.0.1:8080"],
    ["https://App.Example.TEST", "https://app.example.test"],
    ["https://app.example.test:443", "https://app.example.test"],
    ["https://[::1]:8443", "https://[::1]:8443"],
  ])("takes the app's address %s as %s", (APP_URL, url) => {
    expect(loadConfig({ ...LOCAL, APP_URL }).app.url).toBe(url);
  });

  it.each(["local", "ci"])("needs no encryption or mail sign-in in %s", (APP_ENV) => {
    const relaxed: Settings = { ...outsideProduction(APP_ENV), DATABASE_URL: LOCAL.DATABASE_URL };
    const settings = without(without(relaxed, "SMTP_USER"), "SMTP_PASSWORD");
    const { email } = loadConfig(settings);
    expect(email).not.toHaveProperty("credentials");
    expect(email).toMatchObject({ requireTls: false });
  });

  it("encrypts mail in staging", () => {
    expect(loadConfig(outsideProduction("staging")).email).toMatchObject({ requireTls: true });
  });

  it.each(["require", "verify-ca", "verify-full"])("accepts sslmode=%s", (mode) => {
    const DATABASE_URL = `postgres://a:b@db.example.test/app?sslmode=${mode}`;
    expect(problemsWith({ ...PRODUCTION, DATABASE_URL })).toEqual([]);
  });

  it.each(["", "?sslmode=disable"])(
    "accepts an unencrypted database%s in production when told to",
    (query) => {
      const DATABASE_URL = `postgres://a:b@postgres/app${query}`;
      const settings = { ...PRODUCTION, DATABASE_URL, DATABASE_ALLOW_UNENCRYPTED: "true" };
      expect(loadConfig(settings).database.url).toBe(DATABASE_URL);
    },
  );

  it.each([
    "postgres:///app?host=/var/run/postgresql",
    "postgresql://app@[::1]:5432/app",
    "postgres://app:p%40ss@db/app",
  ])("accepts the database address %s", (DATABASE_URL) => {
    expect(problemsWith({ ...LOCAL, DATABASE_URL })).toEqual([]);
  });

  it.each(["localhost", "127.0.0.1", "::1", "mail-1.example.test"])(
    "accepts the mail host %s",
    (SMTP_HOST) => {
      expect(problemsWith({ ...PRODUCTION, SMTP_HOST })).toEqual([]);
    },
  );

  it("gives a triggered run 30 seconds unless told otherwise", () => {
    const { jobs } = loadConfig(without(PRODUCTION, "JOB_RUN_SECONDS"));
    expect(jobs).toMatchObject({ mode: "trigger", runSeconds: 30 });
  });

  it.each(["1", "600"])("accepts a run of %s seconds", (JOB_RUN_SECONDS) => {
    expect(problemsWith({ ...PRODUCTION, JOB_RUN_SECONDS })).toEqual([]);
  });

  it("puts no limit on applications unless told", () => {
    expect(loadConfig(without(PRODUCTION, "MAX_ACTIVE_APPLICATIONS")).applications).toEqual({
      maxActive: undefined,
    });
  });

  it.each(["1", "100"])("accepts a limit of %s open applications", (MAX_ACTIVE_APPLICATIONS) => {
    expect(problemsWith({ ...PRODUCTION, MAX_ACTIVE_APPLICATIONS })).toEqual([]);
  });

  it("ignores the trigger settings in worker mode", () => {
    const config = loadConfig({ ...PRODUCTION, JOBS_MODE: "worker" });
    expect(config.jobs).toEqual({ mode: "worker" });
  });

  it.each([
    "https://key@errors.example.test/1",
    "http://key@localhost:9000/errors/42",
    "https://key@[::1]:9000/7",
  ])("reports errors to %s", (SENTRY_DSN) => {
    expect(loadConfig({ ...LOCAL, SENTRY_DSN }).errorReporting).toEqual({ dsn: SENTRY_DSN });
  });

  it("ignores settings for ports that do not exist yet", () => {
    const later = { PAYMENT_PROVIDER: "x" };
    expect(problemsWith({ ...LOCAL, ...later })).toEqual([]);
  });

  it.each(["1", "100"])("accepts a pool of %s connections", (size) => {
    const { database } = loadConfig({ ...LOCAL, DATABASE_POOL_SIZE: size });
    expect(database.poolSize).toBe(Number(size));
  });

  it("reads the caller's address from the header named, in any capitals", () => {
    const { app } = loadConfig({ ...PRODUCTION, CLIENT_ADDRESS_HEADER: "CF-Connecting-IP" });
    expect(app.clientAddressHeader).toBe("cf-connecting-ip");
  });

  it.each(["1", "65535"])("accepts mail port %s", (SMTP_PORT) => {
    expect(problemsWith({ ...PRODUCTION, SMTP_PORT })).toEqual([]);
  });
});
