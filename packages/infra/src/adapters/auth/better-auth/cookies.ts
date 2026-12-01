// The library speaks in HTTP headers; the app in cookies.
import type { Cookie, SentCookies } from "@travelkind/core";
import { parseSetCookieHeader } from "better-auth/cookies";

type SameSite = Cookie["sameSite"];

const sameSite = (set: string | undefined): SameSite =>
  set === "strict" || set === "none" ? set : "lax";

// The cookies an answer sets or drops. As in a browser, a later one of a name
// replaces an earlier one.
export function cookiesFrom(headers: Headers): Cookie[] {
  const named = new Map<string, Cookie>();
  for (const header of headers.getSetCookie()) {
    for (const [name, set] of parseSetCookieHeader(header)) {
      named.set(name, {
        name,
        value: set.value,
        maxAgeSeconds: set["max-age"],
        path: set.path ?? "/",
        httpOnly: set.httponly === true,
        secure: set.secure === true,
        sameSite: sameSite(set.samesite),
      });
    }
  }
  return [...named.values()];
}

// A request's headers, as a browser holding these cookies would send them.
export function requestHeaders(sent: SentCookies, without?: string) {
  const cookie = Object.entries(sent)
    .filter(([name]) => name !== without)
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join("; ");
  return new Headers({ cookie });
}

// What the browser holds once it has taken an answer's cookies.
export function taking(sent: SentCookies, cookies: ReadonlyArray<Cookie>): SentCookies {
  const held = new Map(Object.entries(sent));
  for (const { name, value, maxAgeSeconds } of cookies) {
    if (maxAgeSeconds === 0) held.delete(name);
    else held.set(name, value);
  }
  return Object.fromEntries(held);
}
