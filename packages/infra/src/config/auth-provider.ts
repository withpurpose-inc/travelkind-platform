// The auth adapter the settings ask for (ADR-03).
import { BRAND_NAME, type AuthProvider, type ProviderSubject, type Role } from "@travelkind/core";
import type { Database } from "@travelkind/db";
import { BETTER_AUTH } from "../adapters/auth/better-auth/name";
import { createBetterAuthProvider } from "../adapters/auth/better-auth/provider";
import { createFakeAuthProvider } from "../adapters/auth/fake";
import { FAKE } from "../adapters/fake-provider";
import type { Config } from "./load-config";

type Dependencies = Readonly<{
  // The app's own pool, which the adapter's tables are reached through.
  pool: Database["pool"];
  rolesOf: (account: ProviderSubject) => Promise<ReadonlyArray<Role>>;
  report: (error: Error) => void;
}>;

export function createAuthProvider(
  { app, auth }: Readonly<{ app: Pick<Config["app"], "url">; auth: Config["auth"] }>,
  { pool, rolesOf, report }: Dependencies,
): AuthProvider {
  const rolesFrom = (provider: string) => (subject: string) => rolesOf({ provider, subject });
  if (auth.provider === FAKE) return createFakeAuthProvider({ rolesOf: rolesFrom(FAKE) });
  return createBetterAuthProvider({
    appName: BRAND_NAME,
    secret: auth.secret,
    baseURL: app.url,
    pool,
    rolesOf: rolesFrom(BETTER_AUTH),
    report,
  });
}
