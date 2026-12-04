// What a form tells once what was asked is done: nothing when nothing was.
import type { ReactNode } from "react";

export function DoneMessage({ children }: Readonly<{ children?: ReactNode }>) {
  if (!children) return null;
  return (
    <p
      role="status"
      className="mb-4 rounded-control bg-status-positive px-4 py-3 text-note font-semibold text-status-positive-ink"
    >
      {children}
    </p>
  );
}
