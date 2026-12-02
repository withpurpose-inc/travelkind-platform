// A box with its label above it.
import type { ReactNode } from "react";

// How every label looks.
const LABEL = "mb-3 block text-note font-semibold";

export function Labelled({
  id,
  label,
  children,
}: Readonly<{ id: string; label: string; children: ReactNode }>) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children}
    </div>
  );
}
