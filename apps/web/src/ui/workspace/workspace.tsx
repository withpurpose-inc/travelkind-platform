// A role's pages: its links down the side, or across the top on a narrow screen,
// and the page beside them.
import type { ReactNode } from "react";

type Props = Readonly<{ nav: ReactNode; children: ReactNode }>;

export function Workspace({ nav, children }: Props) {
  return (
    <div className="page-column grid gap-6 py-6 wide:grid-cols-[var(--sidebar-width)_minmax(0,1fr)] wide:gap-10 wide:py-10">
      <aside className="wide:border-r wide:border-line wide:pr-6">{nav}</aside>
      {/* A page made for the whole width, such as one that failed, fills this
          column instead. */}
      <div className="min-w-0 wrap-anywhere [&_.page-column]:w-full [&_.page-column]:pt-0">
        {children}
      </div>
    </div>
  );
}
