// The frame of a role's area: the way back to the public pages, a way between a
// person's areas where they have more than one, and the way out. It holds nobody
// back: each page does that (server/guard.ts).
import { ROLES } from "@travelkind/core";
import type { ReactNode } from "react";
import { SignOutButton } from "@/features/account/sign-out-button";
import { routes } from "@/features/site/routes";
import { SiteFrame } from "@/features/site/site-frame";
import { currentVisitor } from "@/server/visitor";
import { AREAS } from "./areas";
import { rolesCopy } from "./copy";

export async function AreaFrame({ children }: Readonly<{ children: ReactNode }>) {
  const visitor = await currentVisitor();
  const held = visitor.status === "signed-in" ? visitor.actor.roles : [];
  // In the order the roles are listed, so that a link stays where it was.
  const areas = held.length > 1 ? ROLES.filter((role) => held.includes(role)) : [];
  const items = [
    { href: routes.home, label: rolesCopy.publicHome },
    // Not loaded ahead: once signed out they turn the visit away.
    ...areas.map((role) => ({
      href: AREAS[role].home,
      label: AREAS[role].name,
      prefetch: false as const,
    })),
  ];
  return (
    <SiteFrame items={items} extra={visitor.status !== "signed-out" && <SignOutButton />}>
      {children}
    </SiteFrame>
  );
}
