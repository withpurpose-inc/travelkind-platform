// Made-up settings for the tests. None of these reach a real service.

// Every setting the loader reads, valid under the strictest environment.
export const PRODUCTION = {
  APP_ENV: "production",
  APP_URL: "https://app.example.test",
  CLIENT_ADDRESS_HEADER: "x-real-ip",
  AUTH_PROVIDER: "better-auth",
  AUTH_SECRET: "auth-secret-of-32-characters-min!",
  DATABASE_URL: "postgresql://app:db-pass@db.example.test:5432/travelkind?sslmode=require",
  DATABASE_POOL_SIZE: "20",
  DATABASE_ALLOW_UNENCRYPTED: "false",
  EMAIL_PROVIDER: "smtp",
  EMAIL_FROM: "no-reply@example.test",
  SMTP_HOST: "mail.example.test",
  SMTP_PORT: "587",
  SMTP_USER: "mailer",
  SMTP_PASSWORD: "smtp-pass",
  STORAGE_PROVIDER: "r2",
  STORAGE_ENDPOINT: "https://account.r2.example.test",
  STORAGE_REGION: "auto",
  STORAGE_ACCESS_KEY_ID: "storage-key-id",
  STORAGE_SECRET_ACCESS_KEY: "storage-secret",
  STORAGE_PRIVATE_BUCKET: "private-media",
  STORAGE_PUBLIC_BUCKET: "public-media",
  STORAGE_PUBLIC_BASE_URL: "https://media.example.test",
  JOBS_MODE: "trigger",
  JOB_TRIGGER_SECRET: "trigger-secret-of-32-characters!",
  JOB_RUN_SECONDS: "45",
  MAX_ACTIVE_APPLICATIONS: "3",
  SENTRY_DSN: "https://key@errors.example.test/1",
} as const;

// The least a developer machine needs.
export const LOCAL = {
  APP_ENV: "local",
  APP_URL: "http://localhost:3000",
  AUTH_PROVIDER: "fake",
  DATABASE_URL: "postgres://app:db-pass@localhost:5432/travelkind",
  EMAIL_PROVIDER: "fake",
  JOBS_MODE: "worker",
} as const;

// Every setting, as an environment other than production would have them.
export const outsideProduction = (APP_ENV: string) => ({
  ...PRODUCTION,
  APP_ENV,
});

// Settings with a default, which may be left out.
export const OPTIONAL = [
  "CLIENT_ADDRESS_HEADER",
  "DATABASE_POOL_SIZE",
  "DATABASE_ALLOW_UNENCRYPTED",
  "JOB_RUN_SECONDS",
  "MAX_ACTIVE_APPLICATIONS",
  "SENTRY_DSN",
  // Storage is left unset until something needs it; set, it needs all of these
  // (storage.test.ts).
  "STORAGE_PROVIDER",
  "STORAGE_ENDPOINT",
  "STORAGE_REGION",
  "STORAGE_ACCESS_KEY_ID",
  "STORAGE_SECRET_ACCESS_KEY",
  "STORAGE_PRIVATE_BUCKET",
  "STORAGE_PUBLIC_BUCKET",
  "STORAGE_PUBLIC_BASE_URL",
];

export type Settings = Readonly<Record<string, string | undefined>>;

export const without = (settings: Settings, name: string): Settings => ({
  ...settings,
  [name]: undefined,
});
