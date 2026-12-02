// Whom a code was asked for, between asking and entering it. Kept in a cookie
// that scripts can't read, so that no address is written into a page's address.
// Nothing trusts it: the code is what proves anything.
import "server-only";
import { cookies } from "next/headers";
import { getServices } from "./services";

export type PendingSignIn = Readonly<{
  email: string;
  // Chosen at registration. None when signing in.
  role?: string;
  // The page asked for before signing in, still to be checked.
  next?: string;
  // The code was right, and the second step is what is left.
  secondStep?: boolean;
}>;

export const PENDING_COOKIE = "tk_pending_sign_in";
// A browser drops a cookie whose name and value, as sent, pass this many bytes.
const MOST_BYTES = 4096;
const KEPT = ["email", "role", "next"] as const;
const SECOND_STEP_MARK = "1";
// Long enough to ask for another code a few times.
const KEEP_SECONDS = 60 * 60;

const settings = () => ({
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: getServices().app.url.startsWith("https:"),
});

function written(pending: PendingSignIn): string {
  const value = new URLSearchParams();
  for (const name of KEPT) {
    const held = pending[name];
    if (held !== undefined) value.set(name, held);
  }
  if (pending.secondStep) value.set("secondStep", SECOND_STEP_MARK);
  return value.toString();
}

// Next.js encodes a cookie's value once more as it sends it.
const fits = (value: string) =>
  PENDING_COOKIE.length + encodeURIComponent(value).length <= MOST_BYTES;

export async function keepPending(pending: PendingSignIn): Promise<void> {
  const whole = written(pending);
  // Without room for the page to come back to, signing in goes on without it.
  const value = fits(whole) ? whole : written({ ...pending, next: undefined });
  const held = await cookies();
  held.set(PENDING_COOKIE, value, { ...settings(), maxAge: KEEP_SECONDS });
}

export async function readPending(): Promise<PendingSignIn | undefined> {
  const kept = new URLSearchParams((await cookies()).get(PENDING_COOKIE)?.value);
  const email = kept.get("email");
  if (!email) return undefined;
  return {
    email,
    role: kept.get("role") ?? undefined,
    next: kept.get("next") ?? undefined,
    secondStep: kept.get("secondStep") === SECOND_STEP_MARK ? true : undefined,
  };
}

// The address a code was asked for from this browser, to be shown to it: not
// once the code was entered.
export async function pendingAddress() {
  const pending = await readPending();
  return pending?.secondStep ? undefined : pending?.email;
}

export async function forgetPending(): Promise<void> {
  const held = await cookies();
  held.set(PENDING_COOKIE, "", { ...settings(), maxAge: 0 });
}
