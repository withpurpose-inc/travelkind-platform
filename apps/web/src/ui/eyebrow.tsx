import type { ReactNode } from "react";

const SIZES = { default: "text-eyebrow", large: "text-small" } as const;

// The small capital label's look, for one that sets its own size and space.
export const EYEBROW_LOOK = "font-semibold uppercase tracking-eyebrow text-link";

// The small capital label above a heading.
export function Eyebrow({
  children,
  size = "default",
}: Readonly<{ children: ReactNode; size?: keyof typeof SIZES }>) {
  return <p className={`mb-5 ${EYEBROW_LOOK} ${SIZES[size]}`}>{children}</p>;
}
