// A workspace page on its own: one narrow column, for reading and filling in.
import type { ReactNode } from "react";

export function NarrowPage({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="page-column max-w-195 py-6 wrap-anywhere wide:py-10">{children}</div>;
}
