// Next.js keeps pages that were left, with what was typed into them and what they
// last said. This starts its contents afresh once their page is left.
"use client";

import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";

export function FreshOnReturn({ children }: Readonly<{ children: ReactNode }>) {
  const [visit, setVisit] = useState(0);
  // Cleared up as the page is hidden.
  useLayoutEffect(() => () => setVisit((last) => last + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
