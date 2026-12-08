"use client";

// A part of a page that opens and closes, with a mark that shows which it is.
import { useState, type ReactNode } from "react";
import { PANEL } from "./surface";

type Props = Readonly<{
  // What a link goes to it by.
  id?: string;
  summary: string;
  // Shown beside the summary, such as how far the part is filled in.
  aside?: ReactNode;
  // Opens the part, at first or when it later turns true. It never closes it:
  // that is the reader's to do.
  open?: boolean;
  children: ReactNode;
}>;

export function Disclosure({ id, summary, aside, open = false, children }: Props) {
  // Once asked open it stays asked: a page drawn again must not close a part
  // that is being read, such as a section just saved.
  const [asked, setAsked] = useState(open);
  if (open && !asked) setAsked(true);
  return (
    <details id={id} open={asked} className="group mb-3 scroll-mt-4">
      <summary
        className={`tap-target flex w-full cursor-pointer flex-wrap justify-between gap-3 px-5 py-3 text-small font-semibold hover:bg-sunken ${PANEL}`}
      >
        {/* Wraps its own words, so the mark stays beside them. */}
        <span className="min-w-0 flex-1 basis-40">{summary}</span>
        {aside}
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
