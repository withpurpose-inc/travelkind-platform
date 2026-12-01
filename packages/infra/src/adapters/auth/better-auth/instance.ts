// The Better Auth instance this app signs people in with (docs/02, ADR-03). The
// app calls it from the server. Nothing serves its web addresses, so its own
// rate limits, which cover only those, protect nothing here.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { codeSignIn } from "./code-sign-in";
import { libraryLog, type Report } from "./log";
import { secondStep } from "./second-step";
import { beforeSessionSaved, SESSION_OPTIONS, type RolesOf } from "./sessions";
import { tableName, tablesByName } from "./tables";

export type BetterAuthSettings = Readonly<{
  // The name an authenticator app shows.
  appName: string;
  secret: string;
  // The app's own address: over HTTPS, its cookies are sent no other way.
  baseURL: string;
  pool: Pool;
  rolesOf: RolesOf;
  report: Report;
}>;

// Names the cookies without naming the library.
const COOKIE_PREFIX = "auth";

export function createBetterAuth(settings: BetterAuthSettings) {
  const { appName, secret, baseURL } = settings;
  return betterAuth({
    appName,
    secret,
    baseURL,
    database: drizzleAdapter(drizzle(settings.pool), { provider: "pg", schema: tablesByName() }),
    user: { modelName: tableName("user") },
    account: { modelName: tableName("account") },
    verification: { modelName: tableName("verification") },
    session: { modelName: tableName("session"), ...SESSION_OPTIONS },
    databaseHooks: {
      session: { create: { before: beforeSessionSaved(settings.rolesOf) } },
    },
    plugins: [codeSignIn(secret), secondStep({ table: tableName("twoFactor"), issuer: appName })],
    advanced: { cookiePrefix: COOKIE_PREFIX },
    logger: libraryLog(settings.report),
    telemetry: { enabled: false },
  });
}

export type BetterAuth = ReturnType<typeof createBetterAuth>;
