// A status badge with what it is the status of, for a reader who can't see where
// on the page it sits.
import type { ReactNode } from "react";

export function LabelledStatus({
  label,
  children,
}: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <span>
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}
