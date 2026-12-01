// Who the request for a page is from (docs/02, ADR-03).
import "server-only";
import { cache } from "react";
import { getServices } from "./services";
import { sentCookies } from "./session-cookies";

// A page can't set cookies, so those of a session just ended stay until the next
// form is sent. The session itself has ended.
//
// Asked once for each request: an area's frame and its page share the answer.
export const currentVisitor = cache(async () => {
  // The request is read first: that is what tells the build there is nothing to
  // make ahead of time, before any setting is asked for.
  const sent = await sentCookies();
  return getServices().account.currentSession(sent);
});
