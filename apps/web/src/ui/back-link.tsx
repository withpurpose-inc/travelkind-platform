// The way back to the page this one was opened from. Its arrow is decoration, not
// part of its name.
import { PageLink } from "./page-link";

export function BackLink({ href, children }: Readonly<{ href: string; children: string }>) {
  return (
    <PageLink href={href} className="tap-target mb-4 gap-2 text-note text-link hover:underline">
      <span aria-hidden="true">←</span>
      {children}
    </PageLink>
  );
}
