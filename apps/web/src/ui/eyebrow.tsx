import type { ReactNode } from "react";

const SIZES = { default: "text-eyebrow", large: "text-small" } as const;

// The small capital label above a heading.
export function Eyebrow({
  children,
  size = "default",
}: Readonly<{ children: ReactNode; size?: keyof typeof SIZES }>) {
  return (
    <p className={`mb-5 font-semibold uppercase tracking-eyebrow text-link ${SIZES[size]}`}>
      {children}
    </p>
  );
}
