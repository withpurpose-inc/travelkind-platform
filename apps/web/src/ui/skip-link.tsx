import { PageLink } from "./page-link";

// The first thing a keyboard reaches: jumps past the header.
export function SkipLink({ target, label }: Readonly<{ target: string; label: string }>) {
  return (
    <PageLink
      href={`#${target}`}
      className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10 focus:bg-raised focus:p-3"
    >
      {label}
    </PageLink>
  );
}
