// A role's pages: its links down the side, or across the top on a narrow screen,
// and the page beside them. Down the side they stay in view as the page scrolls.
import type { ReactNode } from "react";

type Props = Readonly<{ nav: ReactNode; children: ReactNode }>;

export function Workspace({ nav, children }: Props) {
  return (
    <div className="page-column grid gap-6 py-6 wide:grid-cols-[var(--sidebar-width)_minmax(0,1fr)] wide:gap-10 wide:py-10">
      <aside className="wide:border-r wide:border-line wide:pr-6">
        {/* Held as far from the top as it starts, and no taller than the screen
            leaves room for: past that it scrolls by itself. The padding keeps a
            focused link's outline from being cut off. */}
        <div className="wide:sticky wide:top-10 wide:-m-1 wide:max-h-[calc(100dvh-var(--spacing)*20)] wide:overflow-y-auto wide:p-1">
          {nav}
        </div>
      </aside>
      {/* A page made for the whole width, such as one that failed, fills this
          column instead. */}
      <div className="min-w-0 wrap-anywhere [&_.page-column]:w-full [&_.page-column]:pt-0">
        {children}
      </div>
    </div>
  );
}
