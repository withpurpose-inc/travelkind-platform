// What a long page keeps in reach at the foot of the screen, over the page.
import type { ReactNode } from "react";
import { PANEL } from "./surface";

export function StickyActionBar({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div
      className={`sticky bottom-3 z-10 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 ${PANEL}`}
    >
      {children}
    </div>
  );
}
