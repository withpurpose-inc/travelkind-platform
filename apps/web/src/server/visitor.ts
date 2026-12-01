// Who the request for a page is from (docs/02, ADR-03).
import "server-only";
import { getServices } from "./services";
import { sentCookies } from "./session-cookies";

// A page can't set cookies, so those of a session just ended stay until the next
// form is sent. The session itself has ended.
export async function currentVisitor() {
  // The request is read first: that is what tells the build there is nothing to
  // make ahead of time, before any setting is asked for.
  const sent = await sentCookies();
  return getServices().account.currentSession(sent);
}
