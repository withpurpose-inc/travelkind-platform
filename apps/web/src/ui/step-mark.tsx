// The round mark of a stage or a numbered part: read out to nobody, as the words
// beside it say what it stands for.
import type { ReactNode } from "react";

const MARKS = {
  done: "border-status-positive bg-status-positive text-status-positive-ink",
  current: "border-action bg-action text-action-ink",
  upcoming: "border-line-strong",
} as const;

export type MarkState = keyof typeof MARKS;

export function StepMark({ state, children }: Readonly<{ state: MarkState; children: ReactNode }>) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-7 shrink-0 place-items-center rounded-pill border text-caption font-semibold ${MARKS[state]}`}
    >
      {children}
    </span>
  );
}
