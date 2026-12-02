// The Better Auth adapter on a database of its own, set up as a release would
// set it up, as the contract cases need it.
import { randomBytes } from "node:crypto";
import type { Role } from "@travelkind/core";
import { Pool } from "pg";
import { afterAll } from "vitest";
import { createTestApp } from "../../../../../tools/test-app";
import { query } from "../../../../../tools/test-database";
import type { BetterAuthSettings } from "../../../src/adapters/auth/better-auth/instance";
import { createBetterAuthProvider } from "../../../src/adapters/auth/better-auth/provider";
import type { AuthSubject } from "../../contracts/auth-provider/subject";
import { authenticatorCode } from "../../../../../tools/authenticator";

// Moves every saved time into the past, as if it had been saved that much
// earlier.
const ageing = (seconds: number) => {
  const earlier = (...columns: string[]) =>
    columns.map((column) => `${column} = ${column} - make_interval(secs => ${seconds})`).join();
  return `
    UPDATE auth_session SET ${earlier("created_at", "updated_at", "expires_at")};
    UPDATE auth_verification SET ${earlier("created_at", "updated_at", "expires_at")};
    UPDATE auth_two_factor SET ${earlier("locked_until")};`;
};

// One for each test file, removed once its tests are done.
export async function createAuthFixture() {
  const app = await createTestApp();
  const pool = new Pool({ connectionString: app.url });
  afterAll(async () => {
    await pool.end();
    await app.drop();
  });
  const roles = new Map<string, ReadonlyArray<Role>>();
  const reported: Error[] = [];
  const settings: BetterAuthSettings = {
    appName: "TravelKind test",
    secret: randomBytes(32).toString("base64url"),
    baseURL: "https://app.example.test",
    pool,
    rolesOf: async (subject) => roles.get(subject) ?? [],
    report: (error) => reported.push(error),
  };
  const subject: AuthSubject = {
    provider: createBetterAuthProvider(settings),
    grant: async (account, role) => {
      roles.set(account, [...(roles.get(account) ?? []), role]);
    },
    pass: async (seconds) => {
      await query(app.url, ageing(seconds));
    },
    authenticator: authenticatorCode,
  };
  return { subject, settings, url: app.url, reported };
}
