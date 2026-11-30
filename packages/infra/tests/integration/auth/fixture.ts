// The sign-in library on a database of its own, set up as a release would set it
// up, with everything the app would supply kept where a test can look at it.
import { randomBytes } from "node:crypto";
import type { Role } from "@travelkind/core";
import { Pool } from "pg";
import { afterAll } from "vitest";
import { createTestApp } from "../../../../../tools/test-app";
import { query } from "../../../../../tools/test-database";
import type { SavedAccount } from "../../../src/adapters/auth/better-auth/accounts";
import {
  createBetterAuth,
  type BetterAuthSettings,
} from "../../../src/adapters/auth/better-auth/instance";

type Sent = Parameters<BetterAuthSettings["sendCode"]>[0];

// An address no other test uses.
export const newAddress = () => `person-${randomBytes(6).toString("hex")}@example.test`;

// Six digits that are not the right ones.
export const wrongCode = (right: string) => (right === "000000" ? "111111" : "000000");

// What a browser would send next: the cookies it held, changed by an answer.
export function cookiesAfter(answer: Headers, held = new Headers()) {
  const jar = new Map<string, string>();
  for (const pair of held.get("cookie")?.split("; ") ?? []) {
    const [name, ...value] = pair.split("=");
    jar.set(name, value.join("="));
  }
  for (const cookie of answer.getSetCookie()) {
    const [pair, ...attributes] = cookie.split("; ");
    const [name, ...value] = pair.split("=");
    if (attributes.some((each) => each.toLowerCase() === "max-age=0")) jar.delete(name);
    else jar.set(name, value.join("="));
  }
  const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
  return new Headers(cookie ? { cookie } : {});
}

// One for each test file, removed once its tests are done.
export async function createAuthFixture() {
  const app = await createTestApp();
  const pool = new Pool({ connectionString: app.url });
  afterAll(async () => {
    await pool.end();
    await app.drop();
  });
  const sent: Sent[] = [];
  const saved: SavedAccount[] = [];
  const roles = new Map<string, ReadonlyArray<Role>>();
  const settings: BetterAuthSettings = {
    appName: "TravelKind test",
    secret: randomBytes(32).toString("base64url"),
    baseURL: "https://app.example.test",
    pool,
    sendCode: async (message) => {
      sent.push(message);
    },
    rolesOf: async (subject) => roles.get(subject) ?? [],
    accountSaved: async (account) => {
      saved.push(account);
    },
  };
  const auth = createBetterAuth(settings);

  const codesFor = (email: string) =>
    sent.filter((message) => message.email === email).map(({ code }) => code);

  // An account as registration will make it: no password, address not yet proven.
  const register = async (email = newAddress()) => {
    const { internalAdapter } = await auth.$context;
    const account = await internalAdapter.createUser(
      { email, name: "", emailVerified: false },
      { method: "email-otp" },
    );
    return { email, subject: account.id };
  };

  const askForCode = (email: string) =>
    auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });

  const newCode = async (email: string) => {
    await askForCode(email);
    const code = codesFor(email).at(-1);
    if (!code) throw new Error("No code was sent.");
    return code;
  };

  const useCode = (email: string, otp: string, headers = new Headers()) =>
    auth.api.signInEmailOTP({ body: { email, otp }, headers, returnHeaders: true });

  // Signs in all the way, and gives what the browser would send from then on.
  const signIn = async (email: string, headers = new Headers()) => {
    const answer = await useCode(email, await newCode(email), headers);
    return cookiesAfter(answer.headers);
  };

  const sessionOf = (headers: Headers) => auth.api.getSession({ headers });

  // The saved sign-ins of one person, with how long each was given.
  const sessions = (subject: string) =>
    query<{
      seconds: number;
      expires_at: Date;
      ip_address: string | null;
      user_agent: string | null;
    }>(
      app.url,
      `SELECT round(extract(epoch FROM expires_at - created_at))::int AS seconds,
              expires_at, ip_address, user_agent
       FROM auth_session WHERE user_id = '${subject}'`,
    );

  // Moves a person's sign-ins into the past, as if made that much earlier.
  const age = (subject: string, interval: string) =>
    query(
      app.url,
      `UPDATE auth_session SET created_at = created_at - interval '${interval}',
         updated_at = updated_at - interval '${interval}',
         expires_at = expires_at - interval '${interval}'
       WHERE user_id = '${subject}'`,
    );

  return {
    auth,
    settings,
    url: app.url,
    saved,
    roles,
    codesFor,
    register,
    askForCode,
    newCode,
    useCode,
    signIn,
    sessionOf,
    sessions,
    age,
  };
}
