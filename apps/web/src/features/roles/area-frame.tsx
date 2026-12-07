// The frame of a role's area: the way back to the public pages, a way between a
// person's areas where they have more than one, the way out, and who is signed
// in. It holds nobody back: each page does that (server/guard.ts).
import { ROLES, type Role } from "@travelkind/core";
import type { ReactNode } from "react";
import { SignOutButton } from "@/features/account/sign-out-button";
import { routes } from "@/features/site/routes";
import { SiteFrame } from "@/features/site/site-frame";
import { currentVisitor } from "@/server/visitor";
import { AREAS } from "./areas";
import { rolesCopy } from "./copy";
import { SignedInAs } from "./signed-in-as";

// Without a role the frame is the account page's, which belongs to no area.
type Props = Readonly<{ role?: Role; children: ReactNode }>;

export async function AreaFrame({ role, children }: Props) {
  const visitor = await currentVisitor();
  const held = visitor.status === "signed-in" ? visitor.actor.roles : [];
  // In the order the roles are listed, so that a link stays where it was. In an
  // area, someone with one role has nowhere else to go.
  const areas = !role || held.length > 1 ? ROLES.filter((each) => held.includes(each)) : [];
  const items = [
    { href: routes.home, label: rolesCopy.publicHome },
    // Not loaded ahead: once signed out they turn the visit away.
    ...areas.map((each) => ({
      href: AREAS[each].home,
      label: AREAS[each].name,
      prefetch: false as const,
    })),
  ];
  return (
    <SiteFrame
      items={items}
      extra={visitor.status !== "signed-out" && <SignOutButton />}
      note={
        visitor.status === "signed-in" && (
          <SignedInAs
            email={visitor.email}
            name={visitor.name}
            area={role && held.includes(role) ? AREAS[role].name : undefined}
            onAccountPage={!role}
          />
        )
      }
    >
      {children}
    </SiteFrame>
  );
}

// The layout of pages that add nothing of their own to the frame.
export const areaLayout = (role?: Role) =>
  function AreaLayout({ children }: Readonly<{ children: ReactNode }>) {
    return <AreaFrame role={role}>{children}</AreaFrame>;
  };
