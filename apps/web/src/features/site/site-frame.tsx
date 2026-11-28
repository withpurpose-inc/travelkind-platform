// The shared header, content area and footer of the public pages.
import type { ReactNode } from "react";
import { SiteFooter } from "@/ui/site-footer";
import { SiteHeader } from "@/ui/site-header";
import { SkipLink } from "@/ui/skip-link";
import { siteCopy } from "./copy";
import { footerLinks, headerLinks, MAIN_ID, routes } from "./routes";

export function SiteFrame({ children }: Readonly<{ children: ReactNode }>) {
  const home = { homeHref: routes.home, homeLabel: siteCopy.homeLabel };
  return (
    <>
      <SkipLink target={MAIN_ID} label={siteCopy.skipLink} />
      <SiteHeader
        {...home}
        items={headerLinks}
        label={siteCopy.navigation.main}
        menuLabel={siteCopy.navigation.menu}
        closeLabel={siteCopy.navigation.close}
      />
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
