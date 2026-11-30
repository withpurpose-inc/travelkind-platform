// The Better Auth instance this app signs people in with (docs/02, ADR-03). The
// app calls it from the server. Nothing serves its web addresses, so its own
// rate limits, which cover only those, protect nothing here.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { accountHooks, type AccountSaved } from "./accounts";
import { codeSignIn, type SendCode } from "./code-sign-in";
import { secondStep } from "./second-step";
import { beforeSessionSaved, SESSION_OPTIONS, type RolesOf } from "./sessions";
import { tableName, tablesByName } from "./tables";

export type BetterAuthSettings = Readonly<{
  // The name an authenticator app shows.
  appName: string;
  secret: string;
  baseURL: string;
  pool: Pool;
  sendCode: SendCode;
  rolesOf: RolesOf;
  accountSaved: AccountSaved;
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
      user: accountHooks(settings.accountSaved),
      session: { create: { before: beforeSessionSaved(settings.rolesOf) } },
    },
    plugins: [
      codeSignIn(secret, settings.sendCode),
      secondStep({ table: tableName("twoFactor"), issuer: appName }),
    ],
    advanced: { cookiePrefix: COOKIE_PREFIX },
    telemetry: { enabled: false },
  });
}
