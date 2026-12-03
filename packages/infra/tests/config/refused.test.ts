// Settings the app refuses to start with, and what it says about them.
import { scrubText } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "../../src";
import { problemsWith } from "./problems";
import {
  LOCAL,
  NOT_IN_PRODUCTION,
  OPTIONAL,
  outsideProduction,
  PRODUCTION,
  without,
} from "./settings";

const refusal = (settings: Parameters<typeof problemsWith>[0]) => problemsWith(settings).join("\n");

describe("missing settings", () => {
  const required = Object.keys(PRODUCTION).filter((name) => !OPTIONAL.includes(name));

  it.each(required)("refuses production without %s", (name) => {
    expect(refusal(without(PRODUCTION, name))).toContain(`${name}: `);
  });

  it.each(["", "   "])("treats %j as missing", (blank) => {
    expect(problemsWith({ ...LOCAL, DATABASE_URL: blank })).toEqual(["DATABASE_URL: is required"]);
  });

  it.each([
    ["SMTP_USER", "SMTP_PASSWORD"],
    ["SMTP_PASSWORD", "SMTP_USER"],
  ])("wants %s when only %s is set, locally too", (missing, set) => {
    const smtp = outsideProduction("local");
    expect(problemsWith(without(smtp, missing))).toEqual([
      `${missing}: is required when ${set} is set`,
    ]);
  });

  it("wants a trigger secret only in trigger mode", () => {
    expect(refusal({ ...LOCAL, JOBS_MODE: "trigger" })).toContain(
      "JOB_TRIGGER_SECRET: is required",
    );
  });
});

describe("unknown choices", () => {
  it.each([
    ["APP_ENV", "prod", "local, ci, staging, production"],
    ["AUTH_PROVIDER", "okta", "better-auth, fake"],
    ["EMAIL_PROVIDER", "mailgun", "smtp, fake"],
    ["JOBS_MODE", "cron", "worker, trigger"],
  ])("refuses %s=%s and lists the choices", (name, value, choices) => {
    expect(problemsWith({ ...LOCAL, [name]: value })).toEqual([
      `${name}: must be one of ${choices}`,
    ]);
  });
});

describe("the fake email provider", () => {
  it("is refused in production", () => {
    expect(problemsWith({ ...PRODUCTION, EMAIL_PROVIDER: "fake" })).toEqual([
      "EMAIL_PROVIDER: the fake provider is not allowed in production",
    ]);
  });
});

describe("the allowed recipients", () => {
  it.each(["local", "ci", "staging"])("must be listed in %s", (APP_ENV) => {
    const settings = without(outsideProduction(APP_ENV), "EMAIL_ALLOWED_RECIPIENTS");
    expect(problemsWith(settings)).toEqual(["EMAIL_ALLOWED_RECIPIENTS: is required"]);
  });

  it("are refused in production, where a list would hold mail back", () => {
    expect(problemsWith({ ...PRODUCTION, ...NOT_IN_PRODUCTION })).toEqual([
      "EMAIL_ALLOWED_RECIPIENTS: must not be set in production",
    ]);
  });

  it.each([
    "volunteer",
    "example.test",
    "@",
    "@example test",
    "a@example.test b@example.test",
    "a@example.test; b@example.test",
    "a@example.test, nobody",
    "*",
    " , ",
  ])("refuses the list %j", (EMAIL_ALLOWED_RECIPIENTS) => {
    const settings = { ...outsideProduction("local"), EMAIL_ALLOWED_RECIPIENTS };
    expect(problemsWith(settings)).toEqual([
      "EMAIL_ALLOWED_RECIPIENTS: must list addresses or @domains, separated by commas",
    ]);
  });
});

describe("malformed values", () => {
  it.each([
    "mysql://a:b@db.example.test/app",
    "db.example.test:5432",
    "https://db.example.test",
    // No server named, as when a deployment leaves the host variable unset.
    "postgres:",
    "postgres://",
    "postgresql:///app",
    "postgres:app",
    // Not an address at all.
    "ask-the-host",
  ])("refuses the database address %s", (DATABASE_URL) => {
    expect(problemsWith({ ...LOCAL, DATABASE_URL })).toEqual([
      "DATABASE_URL: must be a postgres:// or postgresql:// address that names a host",
    ]);
  });

  it.each([
    "smtp://mail.example.test",
    "mail.example.test/inbox",
    "mail example",
    "mail.example.test:587",
    "[::1]:25",
  ])("refuses the mail host %s", (SMTP_HOST) => {
    expect(problemsWith({ ...PRODUCTION, SMTP_HOST })).toEqual([
      "SMTP_HOST: must be a host name on its own",
    ]);
  });

  it.each([
    ["staging", ""],
    ["production", ""],
    ["production", "?sslmode=disable"],
    ["production", "?sslmode=prefer"],
    ["production", "?sslmode=require&sslmode=disable"],
    ["production", "?sslmode=disable&sslmode=require"],
  ])("requires an encrypted database connection in %s%s", (APP_ENV, query) => {
    const DATABASE_URL = `postgres://a:b@db.example.test/app${query}`;
    const settings = APP_ENV === "production" ? PRODUCTION : outsideProduction(APP_ENV);
    expect(problemsWith({ ...settings, DATABASE_URL })).toEqual([
      "DATABASE_URL: outside local and ci, sslmode must be one of require, verify-ca, verify-full",
    ]);
  });

  it.each(["false", ""])("still requires encryption when allowing none is %j", (allow) => {
    const DATABASE_URL = "postgres://a:b@db.example.test/app";
    const settings = { ...PRODUCTION, DATABASE_URL, DATABASE_ALLOW_UNENCRYPTED: allow };
    expect(refusal(settings)).toContain("DATABASE_URL: outside local and ci, sslmode");
  });

  it.each(["yes", "TRUE", "1"])("refuses %s for allowing no encryption", (allow) => {
    expect(problemsWith({ ...PRODUCTION, DATABASE_ALLOW_UNENCRYPTED: allow })).toEqual([
      "DATABASE_ALLOW_UNENCRYPTED: must be one of true, false",
    ]);
  });

  it.each(["SMTP_USER", "SMTP_PASSWORD"])("requires %s in staging", (name) => {
    const staging = outsideProduction("staging");
    const neither = without(without(staging, "SMTP_USER"), "SMTP_PASSWORD");
    expect(refusal(neither)).toContain(`${name}: is required`);
  });

  it.each(["0", "65536", "abc", "25.5", "-25", "1e3"])("refuses mail port %s", (SMTP_PORT) => {
    expect(problemsWith({ ...PRODUCTION, SMTP_PORT })).toEqual([
      "SMTP_PORT: must be a whole number from 1 to 65535",
    ]);
  });

  it.each(["0", "101", "ten", "2.5", "-1"])("refuses a pool of %s connections", (size) => {
    expect(problemsWith({ ...PRODUCTION, DATABASE_POOL_SIZE: size })).toEqual([
      "DATABASE_POOL_SIZE: must be a whole number from 1 to 100",
    ]);
  });

  it("refuses a sender that is not an email address", () => {
    expect(problemsWith({ ...PRODUCTION, EMAIL_FROM: "TravelKind" })).toEqual([
      "EMAIL_FROM: must be an email address",
    ]);
  });

  it.each(["0", "601", "ten", "2.5"])("refuses a run of %s seconds", (JOB_RUN_SECONDS) => {
    expect(problemsWith({ ...PRODUCTION, JOB_RUN_SECONDS })).toEqual([
      "JOB_RUN_SECONDS: must be a whole number from 1 to 600",
    ]);
  });

  it("refuses a short trigger secret", () => {
    const JOB_TRIGGER_SECRET = "x".repeat(31);
    expect(problemsWith({ ...PRODUCTION, JOB_TRIGGER_SECRET })).toEqual([
      "JOB_TRIGGER_SECRET: must be at least 32 characters",
    ]);
  });

  // None of these can arrive in a request's header as written.
  it.each([
    ["a space at its end", " "],
    ["a space inside", " x"],
    ["a line break", "\nx"],
    ["a letter outside ASCII", "ł"],
  ])("refuses a trigger secret with %s", (_, added) => {
    const JOB_TRIGGER_SECRET = `${"x".repeat(32)}${added}`;
    expect(problemsWith({ ...PRODUCTION, JOB_TRIGGER_SECRET })).toEqual([
      "JOB_TRIGGER_SECRET: must be visible ASCII characters, with no spaces",
    ]);
  });
});

describe("the error reporting address", () => {
  it.each([
    "errors.example.test/1",
    "ftp://key@errors.example.test/1",
    "https://errors.example.test/1",
    "https://key@errors.example.test",
    "https://key@errors.example.test/project",
    // Each of these reads as a web address, yet the reporting library would
    // report nothing, without stopping the app.
    " https://key@errors.example.test/1",
    "HTTPS://key@errors.example.test/1",
    "https:key@errors.example.test/1",
    "https://k-e.y@errors.example.test/1",
    // The old form with a secret part, which browsers must not be given.
    "https://key:secret@errors.example.test/1",
    "https://key@errors~example.test/1",
  ])("is refused as %j", (SENTRY_DSN) => {
    expect(problemsWith({ ...LOCAL, SENTRY_DSN })).toEqual([
      "SENTRY_DSN: must be a Sentry DSN: a web address with a key, a host and a project number",
    ]);
  });
});

describe("the header with the caller's address", () => {
  it.each(["x forwarded for", "x-real-ip: 1.2.3.4", "x_real_ip", "x-real-ip,x-forwarded-for"])(
    "is refused as %j, which is no header name",
    (CLIENT_ADDRESS_HEADER) => {
      expect(problemsWith({ ...PRODUCTION, CLIENT_ADDRESS_HEADER })).toEqual([
        "CLIENT_ADDRESS_HEADER: must be a header name",
      ]);
    },
  );
});

describe("the refusal", () => {
  it("names every problem at once", () => {
    const names = problemsWith({ APP_ENV: "production", EMAIL_PROVIDER: "fake" }).map(
      (problem) => problem.split(":")[0],
    );
    expect(names).toEqual([
      "APP_URL",
      "DATABASE_URL",
      "AUTH_PROVIDER",
      "EMAIL_PROVIDER",
      "JOBS_MODE",
    ]);
  });

  it("is one error whose message lists them", () => {
    const settings = without(without(LOCAL, "DATABASE_URL"), "EMAIL_PROVIDER");
    expect(() => loadConfig(settings)).toThrow(ConfigError);
    expect(() => loadConfig(settings)).toThrow(
      "Invalid configuration:\n- DATABASE_URL: is required\n- EMAIL_PROVIDER: must be one of smtp, fake",
    );
  });

  // The log takes private things out of what it is given: the refusal's own
  // words must not be taken for them.
  it("reads the same once logged", () => {
    const wrong = Object.fromEntries(Object.keys(PRODUCTION).map((name) => [name, "wrong value"]));
    for (const settings of [{ ...wrong, APP_ENV: "production" }, { APP_ENV: "local" }]) {
      const text = refusal(settings);
      expect(text).toContain("DATABASE_URL: ");
      expect(scrubText(text)).toBe(text);
    }
    expect(refusal({ ...wrong, APP_ENV: "production" })).toContain("SENTRY_DSN: ");
  });

  it("never repeats a value, which may be a secret", () => {
    const secrets = {
      APP_URL: "https://hunter6.example.test/hunter7",
      DATABASE_URL: "mysql://root:hunter2@db",
      AUTH_SECRET: "hunter8",
      SMTP_PORT: "hunter3",
      EMAIL_FROM: "hunter4",
      JOB_TRIGGER_SECRET: "hunter5",
    };
    const text = refusal({ ...PRODUCTION, ...secrets });
    expect(text.split("\n")).toHaveLength(6);
    expect(text).not.toContain("hunter");
  });
});
