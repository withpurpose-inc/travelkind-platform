// What the in-memory auth provider keeps: accounts, sessions, and the cookies
// that point to them.
import { randomUUID } from "node:crypto";
import { signInSeconds, type Cookie, type Role, type SentCookies } from "@travelkind/core";

export const SESSION_COOKIE = "fake_session";
export const CHALLENGE_COOKIE = "fake_second_step";

type Code = { readonly digits: string; readonly expiresAt: number; wrong: number };

export type Account = {
  readonly subject: string;
  email: string;
  // Whether it has ever been signed in to.
  proven?: boolean;
  code?: Code;
  // The code for the address it is to move to.
  move?: Code & { readonly to: string };
  secondStep?: {
    readonly secret: string;
    readonly backupCodes: Set<string>;
    confirmed: boolean;
    wrong: number;
    lockedUntil: number;
  };
};

type Session = Readonly<{ account: Account; signedInAt: number; expiresAt: number }>;
// A sign-in that waits for its second step.
type Challenge = { readonly account: Account; readonly expiresAt: number; wrong: number };

export type FakeAuthDependencies = Readonly<{
  // The roles the app holds for an account, which decide how long it is signed in.
  rolesOf: (subject: string) => Promise<ReadonlyArray<Role>>;
  // The time, in milliseconds.
  now?: () => number;
}>;

export const cookie = (name: string, value: string, maxAgeSeconds: number): Cookie => ({
  name,
  value,
  maxAgeSeconds,
  path: "/",
  httpOnly: true,
  secure: true,
  sameSite: "lax",
});

export const dropped = (name: string) => cookie(name, "", 0);

export function createState({ rolesOf, now = Date.now }: FakeAuthDependencies) {
  const sessions = new Map<string, Session>();

  const open = (session: Session) => {
    const token = randomUUID();
    sessions.set(token, session);
    return cookie(SESSION_COOKIE, token, Math.ceil((session.expiresAt - now()) / 1000));
  };

  return {
    now,
    // By address.
    accounts: new Map<string, Account>(),
    // By the value of its cookie.
    challenges: new Map<string, Challenge>(),
    // A session that lasts as long as the account's roles allow, from when the
    // person signed in.
    async signIn(account: Account, signedInAt = now()) {
      const seconds = signInSeconds(await rolesOf(account.subject));
      return open({ account, signedInAt, expiresAt: signedInAt + seconds * 1000 });
    },
    // The browser's session, while it lasts.
    live(sent: SentCookies) {
      const session = sessions.get(sent[SESSION_COOKIE]);
      return session && now() < session.expiresAt ? session : undefined;
    },
    end(sent: SentCookies) {
      sessions.delete(sent[SESSION_COOKIE]);
    },
    // Each of the account's sessions, but the one with this token.
    endAll(account: Account, except?: string) {
      for (const [token, session] of sessions) {
        if (session.account === account && token !== except) sessions.delete(token);
      }
    },
  };
}

export type State = ReturnType<typeof createState>;
