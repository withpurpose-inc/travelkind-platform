// Providers that get sessions or signing out wrong, one way each.
import type { SentCookies } from "@travelkind/core";
import { cookiesOf, keep, type AuthSubject } from "../../auth-provider/subject";
import type { Create } from "../../contract";
import { broken, faulty, SOMEONE, type Break } from "./broken";

const namesAnother: Break = (real) => ({
  async session(sent) {
    const session = await real.session(sent);
    return session && { ...session, email: SOMEONE.email };
  },
});

const letsAnyoneIn: Break = (real) => ({
  session: async (sent) => (await real.session(sent)) ?? SOMEONE,
});

// Has the browser drop its cookie, and keeps the session.
const onlyDropsCookies: Break = (real) => ({ signOut: () => real.signOut({}) });

// Signs everyone out when the browser names no session.
const endsEveryone: Break = (real) => {
  const browsers: SentCookies[] = [];
  return {
    async signIn(email, code) {
      const attempt = await real.signIn(email, code);
      browsers.push(keep({}, cookiesOf(attempt)));
      return attempt;
    },
    async signOut(sent) {
      const ended = Object.keys(sent).length ? [sent] : browsers;
      const cookies = await Promise.all(ended.map((each) => real.signOut(each)));
      return cookies.flat();
    },
  };
};

const opensCookies: Break = (real) => ({
  async signOut(sent) {
    const cookies = await real.signOut(sent);
    return cookies.map((cookie) => ({ ...cookie, httpOnly: false }));
  },
});

export const BROKEN_SESSIONS: Readonly<Record<string, Create<AuthSubject>>> = {
  "signs in with the code, and the session says who": broken(namesAnother),
  "has no session for a browser that has not signed in": broken(letsAnyoneIn),
  "ends a sign-in after the longest it may last, used or not": faulty({ timeStands: true }),
  "ends an Admin's sign-in sooner": faulty({ rolesUnknown: true }),
  "signs out the browser's own sign-in, for good": broken(onlyDropsCookies),
  "ends nobody's sign-in for a browser that has none": broken(endsEveryone),
  "keeps its cookies from scripts, other sites and plain connections": broken(opensCookies),
};
