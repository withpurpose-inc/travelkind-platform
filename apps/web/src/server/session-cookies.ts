// The cookies of a request, as the sign-in rules read and set them (docs/02,
// ADR-03).
import "server-only";
import type { Cookie, SentCookies } from "@travelkind/core";
import { cookies } from "next/headers";

// As Next.js holds them now, which includes any set earlier in the same request.
export async function sentCookies(): Promise<SentCookies> {
  const held = await cookies();
  return Object.fromEntries(held.getAll().map(({ name, value }) => [name, value]));
}

// Only an action or a route may set cookies. One with a maxAgeSeconds of 0 is
// dropped by the browser.
export async function keepCookies(given: ReadonlyArray<Cookie>): Promise<void> {
  const held = await cookies();
  for (const { name, value, maxAgeSeconds, ...rest } of given) {
    held.set(name, value, { ...rest, maxAge: maxAgeSeconds });
  }
}
