// The way from the start of a list to the whole of it.
import type { ReactNode } from "react";
import { PageLink } from "../page-link";

export function MoreLink({ href, children }: Readonly<{ href: string; children: ReactNode }>) {
  return (
    <PageLink
      href={href}
      prefetch={false}
      className="tap-target mt-3 text-note text-link underline"
    >
      {children}
    </PageLink>
  );
}
