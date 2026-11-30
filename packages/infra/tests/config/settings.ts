// Made-up settings for the tests. None of these reach a real service.

// Every setting the loader reads, valid under the strictest environment.
export const PRODUCTION = {
  APP_ENV: "production",
  DATABASE_URL: "postgresql://app:db-pass@db.example.test:5432/travelkind?sslmode=require",
  DATABASE_POOL_SIZE: "20",
  EMAIL_PROVIDER: "smtp",
  EMAIL_FROM: "no-reply@example.test",
  SMTP_HOST: "mail.example.test",
  SMTP_PORT: "587",
  SMTP_USER: "mailer",
  SMTP_PASSWORD: "smtp-pass",
  JOBS_PROVIDER: "pg-boss",
  JOBS_MODE: "trigger",
  JOB_TRIGGER_SECRET: "trigger-secret-of-32-characters!",
  JOB_RUN_SECONDS: "45",
  SENTRY_DSN: "https://key@errors.example.test/1",
} as const;

// The least a developer machine needs.
export const LOCAL = {
  APP_ENV: "local",
  DATABASE_URL: "postgres://app:db-pass@localhost:5432/travelkind",
  EMAIL_PROVIDER: "fake",
  JOBS_PROVIDER: "pg-boss",
  JOBS_MODE: "worker",
} as const;

// Required everywhere but production, which refuses it.
export const NOT_IN_PRODUCTION = { EMAIL_ALLOWED_RECIPIENTS: "@example.test" } as const;

// Every setting, as an environment other than production would have them.
export const outsideProduction = (APP_ENV: string) => ({
  ...PRODUCTION,
  ...NOT_IN_PRODUCTION,
  APP_ENV,
});

// Settings with a default, which may be left out.
export const OPTIONAL = ["DATABASE_POOL_SIZE", "JOB_RUN_SECONDS", "SENTRY_DSN"];

export type Settings = Readonly<Record<string, string | undefined>>;

export const without = (settings: Settings, name: string): Settings => ({
  ...settings,
  [name]: undefined,
});
