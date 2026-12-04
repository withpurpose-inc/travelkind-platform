// A set of places to go, each a card.
import { PageLink } from "../page-link";
import { SURFACE } from "./card";
import type { WorkspaceLink } from "./workspace-nav";

export function LinkCards({ links }: Readonly<{ links: ReadonlyArray<WorkspaceLink> }>) {
  return (
    <ul className="grid gap-3 roomy:grid-cols-2">
      {links.map(({ href, label }) => (
        <li key={href}>
          <PageLink
            href={href}
            prefetch={false}
            className={`lift tap-target w-full justify-between gap-4 px-5 py-4 text-small font-semibold ${SURFACE}`}
          >
            {label}
            <span aria-hidden="true" className="text-link">
              →
            </span>
          </PageLink>
        </li>
      ))}
    </ul>
  );
}
