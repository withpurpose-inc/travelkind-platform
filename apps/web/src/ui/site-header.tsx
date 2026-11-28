import { Suspense } from "react";
import { BrandLockup } from "./brand-lockup";
import { NavList, SiteNav, type NavProps } from "./site-nav";

type Props = NavProps & Readonly<{ homeHref: string; homeLabel: string }>;

export function SiteHeader({ homeHref, homeLabel, ...nav }: Props) {
  return (
    <header className="page-column flex min-h-27.5 flex-wrap items-center justify-between gap-5.5 border-b border-line pt-5 pb-4.5 wide:gap-7 wide:py-6">
      <BrandLockup href={homeHref} label={homeLabel} variant="header" />
      {/* Reading the current path can suspend on routes with unknown parameters. */}
      <Suspense fallback={<NavList {...nav} current={null} />}>
        <SiteNav {...nav} />
      </Suspense>
    </header>
  );
}
