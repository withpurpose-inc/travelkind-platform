// The cookies of a request, as the sign-in rules read and set them (docs/02,
// ADR-03).
import "server-only";
import type { Cookie, SentCookies } from "@travelkind/core";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";

// A request's cookies by name, wherever Next.js holds them.
export function byName(held: Pick<NextRequest["cookies"], "getAll">): SentCookies {
  return Object.fromEntries(held.getAll().map(({ name, value }) => [name, value]));
}

// Sets each on an answer. One with a maxAgeSeconds of 0 is dropped by the
// browser.
export function putCookies(
  held: Pick<NextResponse["cookies"], "set">,
  given: ReadonlyArray<Cookie>,
): void {
  for (const { name, value, maxAgeSeconds, ...rest } of given) {
    held.set(name, value, { ...rest, maxAge: maxAgeSeconds });
  }
}

// As Next.js holds them now, which includes any set earlier in the same request.
export async function sentCookies(): Promise<SentCookies> {
  return byName(await cookies());
}

// Only an action or a route may set cookies.
export async function keepCookies(given: ReadonlyArray<Cookie>): Promise<void> {
  putCookies(await cookies(), given);
}
