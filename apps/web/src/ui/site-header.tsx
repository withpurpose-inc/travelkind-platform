import type { ReactNode } from "react";
import { BrandLockup } from "./brand-lockup";
import { SiteNav, type NavProps } from "./site-nav";

type Props = NavProps &
  // `note` is a line of its own under the logo and links.
  Readonly<{ homeHref: string; homeLabel: string; note?: ReactNode }>;

export function SiteHeader({ homeHref, homeLabel, note, ...nav }: Props) {
  return (
    <header className="page-column flex min-h-27.5 flex-wrap items-center justify-between gap-5.5 border-b border-line pt-5 pb-4.5 wide:gap-7 wide:py-6">
      <BrandLockup href={homeHref} label={homeLabel} variant="header" />
      <SiteNav {...nav} />
      {note}
    </header>
  );
}
