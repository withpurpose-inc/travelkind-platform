import type { ReactNode } from "react";
import { PageLink } from "./page-link";

// The main action on a page: ink text on the orange fill.
export function ActionLink({ href, children }: Readonly<{ href: string; children: ReactNode }>) {
  return (
    <PageLink
      href={href}
      className="flex min-h-12 flex-wrap items-center justify-between gap-6 rounded-control border border-action bg-action px-5.5 py-3.25 text-small font-semibold text-action-ink hover:bg-action-hover wide:inline-flex"
    >
      {children}
      <span aria-hidden="true">→</span>
    </PageLink>
  );
}
