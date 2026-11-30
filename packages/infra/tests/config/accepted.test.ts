// Settings the app starts with, and what the rest of the code is given.
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src";
import { problemsWith } from "./problems";
import { LOCAL, outsideProduction, PRODUCTION, without, type Settings } from "./settings";

describe("accepted settings", () => {
  it("gives a complete production configuration", () => {
    expect(loadConfig(PRODUCTION)).toEqual({
      appEnv: "production",
      database: { url: PRODUCTION.DATABASE_URL, poolSize: 20 },
      email: {
        provider: "smtp",
        from: "no-reply@example.test",
        host: "mail.example.test",
        port: 587,
        requireTls: true,
        credentials: { user: "mailer", password: "smtp-pass" },
      },
      jobs: {
        provider: "pg-boss",
        mode: "trigger",
        triggerSecret: PRODUCTION.JOB_TRIGGER_SECRET,
        runSeconds: 45,
      },
      errorReporting: { dsn: PRODUCTION.SENTRY_DSN },
    });
  });

  it("gives a minimal local configuration", () => {
    expect(loadConfig(LOCAL)).toEqual({
      appEnv: "local",
      database: { url: LOCAL.DATABASE_URL, poolSize: 10 },
      email: { provider: "fake" },
      jobs: { provider: "pg-boss", mode: "worker" },
      errorReporting: {},
    });
  });

  it.each(["local", "ci", "staging"])("allows the fake email provider in %s", (APP_ENV) => {
    const DATABASE_URL = PRODUCTION.DATABASE_URL;
    expect(problemsWith({ ...LOCAL, APP_ENV, DATABASE_URL })).toEqual([]);
  });

  it.each(["local", "ci"])("needs no encryption or mail sign-in in %s", (APP_ENV) => {
    const relaxed: Settings = { ...outsideProduction(APP_ENV), DATABASE_URL: LOCAL.DATABASE_URL };
    const settings = without(without(relaxed, "SMTP_USER"), "SMTP_PASSWORD");
    const { email } = loadConfig(settings);
    expect(email).not.toHaveProperty("credentials");
    expect(email).toMatchObject({ requireTls: false });
  });

  it("encrypts mail in staging, and keeps it to the listed recipients", () => {
    const EMAIL_ALLOWED_RECIPIENTS = " rachael@example.test, @team.example.test ,";
    const staging = { ...outsideProduction("staging"), EMAIL_ALLOWED_RECIPIENTS };
    expect(loadConfig(staging).email).toMatchObject({
      requireTls: true,
      allowedRecipients: ["rachael@example.test", "@team.example.test"],
    });
  });

  it.each(["require", "verify-ca", "verify-full"])("accepts sslmode=%s", (mode) => {
    const DATABASE_URL = `postgres://a:b@db.example.test/app?sslmode=${mode}`;
    expect(problemsWith({ ...PRODUCTION, DATABASE_URL })).toEqual([]);
  });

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

  it("ignores the trigger settings in worker mode", () => {
    const config = loadConfig({ ...PRODUCTION, JOBS_MODE: "worker" });
    expect(config.jobs).toEqual({ provider: "pg-boss", mode: "worker" });
  });

  it.each([
    "https://key@errors.example.test/1",
    "http://key@localhost:9000/errors/42",
    "https://key@[::1]:9000/7",
  ])("reports errors to %s", (SENTRY_DSN) => {
    expect(loadConfig({ ...LOCAL, SENTRY_DSN }).errorReporting).toEqual({ dsn: SENTRY_DSN });
  });

  it("ignores settings for ports that do not exist yet", () => {
    const later = { AUTH_PROVIDER: "x", STORAGE_PROVIDER: "x", PAYMENT_PROVIDER: "x" };
    expect(problemsWith({ ...LOCAL, ...later })).toEqual([]);
  });

  it.each(["1", "100"])("accepts a pool of %s connections", (size) => {
    const { database } = loadConfig({ ...LOCAL, DATABASE_POOL_SIZE: size });
    expect(database.poolSize).toBe(Number(size));
  });

  it.each(["1", "65535"])("accepts mail port %s", (SMTP_PORT) => {
    expect(problemsWith({ ...PRODUCTION, SMTP_PORT })).toEqual([]);
  });
});
