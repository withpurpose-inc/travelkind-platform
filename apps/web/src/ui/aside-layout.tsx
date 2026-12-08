// A page with something beside it, which goes below on a narrow screen.
import type { ReactNode } from "react";

type Props = Readonly<{
  children: ReactNode;
  // An <aside>, or nothing: the page keeps its width either way.
  aside?: ReactNode;
}>;

export function AsideLayout({ children, aside }: Props) {
  return (
    <div className="page-column grid gap-8 py-6 wrap-anywhere wide:py-10 roomy:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">{children}</div>
      {aside}
    </div>
  );
}
