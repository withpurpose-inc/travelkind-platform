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
}>;

export const PENDING_COOKIE = "tk_pending_sign_in";
// Long enough to ask for another code a few times.
const KEEP_SECONDS = 60 * 60;

const settings = () => ({
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: getServices().app.url.startsWith("https:"),
});

export async function keepPending({ email, role }: PendingSignIn): Promise<void> {
  const value = new URLSearchParams(role === undefined ? { email } : { email, role });
  const held = await cookies();
  held.set(PENDING_COOKIE, value.toString(), { ...settings(), maxAge: KEEP_SECONDS });
}

export async function readPending(): Promise<PendingSignIn | undefined> {
  const kept = new URLSearchParams((await cookies()).get(PENDING_COOKIE)?.value);
  const email = kept.get("email");
  return email ? { email, role: kept.get("role") ?? undefined } : undefined;
}

// The address a code was asked for from this browser, to be shown to it.
export const pendingAddress = async () => (await readPending())?.email;

export async function forgetPending(): Promise<void> {
  const held = await cookies();
  held.set(PENDING_COOKIE, "", { ...settings(), maxAge: 0 });
}
