// A box with its label above it.
import type { ReactNode } from "react";

// How every label looks.
const LABEL = "mb-3 block text-note font-semibold";

// What names the help under a field's label.
export const hintId = (id: string) => `${id}-hint`;

export function Labelled({
  id,
  label,
  hint,
  children,
}: Readonly<{ id: string; label: string; hint?: string; children: ReactNode }>) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className={hint ? LABEL.replace("mb-3", "mb-1") : LABEL}>
        {label}
      </label>
      {hint && (
        <p id={hintId(id)} className="mb-3 text-note">
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}
