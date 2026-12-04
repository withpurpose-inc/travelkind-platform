// A part of a page that opens and closes, with a mark that shows which it is.
import type { ReactNode } from "react";
import { PANEL } from "./card";

export function Disclosure({
  summary,
  children,
}: Readonly<{ summary: string; children: ReactNode }>) {
  return (
    <details className="group mb-3">
      <summary
        className={`tap-target flex w-full cursor-pointer justify-between gap-4 px-5 py-3 text-small font-semibold hover:bg-sunken ${PANEL}`}
      >
        <span>{summary}</span>
        <span
          aria-hidden="true"
          className="text-link group-open:rotate-90 motion-safe:transition-transform"
        >
          →
        </span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}
