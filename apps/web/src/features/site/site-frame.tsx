// The shared header, content area and footer: the public pages' and the role
// areas'.
import type { ReactNode } from "react";
import { SiteFooter } from "@/ui/site-footer";
import { SiteHeader } from "@/ui/site-header";
import type { NavItem } from "@/ui/site-nav";
import { SkipLink } from "@/ui/skip-link";
import { siteCopy } from "./copy";
import { footerLinks, headerLinks, MAIN_ID, routes } from "./routes";

type Props = Readonly<{
  children: ReactNode;
  // The header's links, and what follows them, where they differ from the
  // public pages'.
  items?: ReadonlyArray<NavItem>;
  extra?: ReactNode;
  // A line of its own at the foot of the header.
  note?: ReactNode;
}>;

export function SiteFrame({ children, items = headerLinks, extra, note }: Props) {
  const home = { homeHref: routes.home, homeLabel: siteCopy.homeLabel };
  return (
    <>
      <SkipLink target={MAIN_ID} label={siteCopy.skipLink} />
      <SiteHeader
        {...home}
        items={items}
        label={siteCopy.navigation.main}
        menuLabel={siteCopy.navigation.menu}
        closeLabel={siteCopy.navigation.close}
        note={note}
      >
        {extra}
      </SiteHeader>
      <main id={MAIN_ID} tabIndex={-1} className="flex-1">
        {children}
      </main>
      <SiteFooter
        {...home}
        note={siteCopy.footerNote}
        label={siteCopy.navigation.footer}
        items={footerLinks}
      />
    </>
  );
}
