"use client";
// What the public pages' header says of the visitor: signing in to one who is
// not, and who is signed in, with the way to their areas and the way out, to one
// who is. The pages are the same for everyone and made ahead of time, so the
// browser asks who is looking once it has them (app/api/session); until then the
// header offers signing in, which without scripts it keeps on doing.
import { ROLES } from "@travelkind/core";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SignOutButton } from "@/features/account/sign-out-button";
import { siteCopy } from "@/features/site/copy";
import { routes } from "@/features/site/routes";
import { NAV_EMPHASIS, NAV_LINK } from "@/ui/nav-styles";
import { PageLink } from "@/ui/page-link";
import { AREAS } from "./areas";
import { SignedInAs } from "./signed-in-as";
import { SESSION_ROUTE, SIGNED_OUT, type Who } from "./who";

const Looking = createContext<Who>(SIGNED_OUT);

// Asks who is looking when a page is shown, and again at each page after it: the
// header stays while the pages change, and signing in or out changes who it is.
// Each page arrives as new children. (The path is not read for this: reading it
// can make the browser ask the server for the page's address.)
export function WhoIsLooking({ children }: Readonly<{ children: ReactNode }>) {
  const [who, setWho] = useState<Who>(SIGNED_OUT);
  useEffect(() => {
    let current = true;
    fetch(SESSION_ROUTE, { cache: "no-store" })
      .then((answer) => (answer.ok ? (answer.json() as Promise<Who>) : SIGNED_OUT))
      .catch(() => SIGNED_OUT)
      .then((found) => current && setWho(found));
    return () => {
      current = false;
    };
  }, [children]);
  return <Looking value={who}>{children}</Looking>;
}

function SignInLink() {
  return (
    <PageLink href={routes.signIn} className={`${NAV_LINK} ${NAV_EMPHASIS}`}>
      {siteCopy.links.signIn}
      <span aria-hidden="true">↗</span>
    </PageLink>
  );
}

// After the header's links.
export function AccountLinks() {
  const who = useContext(Looking);
  if (who.status === "signed-out") return <SignInLink />;
  // In the order the roles are listed, so that a link stays where it was.
  const held = who.status === "signed-in" ? ROLES.filter((role) => who.roles.includes(role)) : [];
  return (
    <>
      {held.map((role) => (
        // Not loaded ahead: once signed out they turn the visit away.
        <PageLink key={role} href={AREAS[role].home} prefetch={false} className={NAV_LINK}>
          {AREAS[role].name}
        </PageLink>
      ))}
      <SignOutButton />
    </>
  );
}

// A line of its own under the header's links.
export function SignedInLine() {
  const who = useContext(Looking);
  return who.status === "signed-in" ? <SignedInAs email={who.email} name={who.name} /> : null;
}
