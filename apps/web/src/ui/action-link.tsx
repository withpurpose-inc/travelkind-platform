import type { ReactNode } from "react";
import { ACTION_STYLE } from "./action-style";
import { PageLink } from "./page-link";

// The main action on a page: ink text on the orange fill.
export function ActionLink({
  href,
  prefetch,
  children,
}: Readonly<{ href: string; prefetch?: false; children: ReactNode }>) {
  return (
    <PageLink href={href} prefetch={prefetch} className={`${ACTION_STYLE} wide:inline-flex`}>
      {children}
      <span aria-hidden="true">→</span>
    </PageLink>
  );
}
