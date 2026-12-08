// A box with its label above it.
import type { ReactNode } from "react";

// How every label looks, closer to the help where there is some.
export const labelStyle = (hint?: string) =>
  `${hint ? "mb-1" : "mb-3"} block text-note font-semibold`;

// What names the help under a field's label.
export const hintId = (id: string) => `${id}-hint`;

export function Hint({ id, children }: Readonly<{ id: string; children?: string }>) {
  if (!children) return null;
  return (
    <p id={hintId(id)} className="mb-3 text-note">
      {children}
    </p>
  );
}

export function Labelled({
  id,
  label,
  hint,
  children,
}: Readonly<{ id: string; label: string; hint?: string; children: ReactNode }>) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className={labelStyle(hint)}>
        {label}
      </label>
      <Hint id={id}>{hint}</Hint>
      {children}
    </div>
  );
}
