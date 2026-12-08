// The links of a workspace. The one for the open page is marked, and one that is
// on its way says so.
"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { EYEBROW_LOOK } from "../eyebrow";
import { PageLink, useLinkStatus } from "../page-link";
import { Spinner } from "../spinner";

type WorkspaceLink = Readonly<{
  href: string;
  label: string;
  // How many there are of what it leads to: left out, or none, nothing is shown.
  count?: number;
}>;

type Props = Readonly<{
  label: string;
  // The workspace's own start comes first: it is marked only on its own page,
  // and each other link on the pages under it too.
  links: ReadonlyArray<WorkspaceLink>;
}>;

const LINK = [
  "tap-target w-full justify-between gap-3 rounded-control px-3 text-note",
  "hover:bg-sunken",
  "aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-link",
].join(" ");

function Pending() {
  return useLinkStatus().pending ? <Spinner /> : null;
}

function List({ links, current }: Pick<Props, "links"> & Readonly<{ current: string }>) {
  const isOpen = (href: string, at: number) =>
    current === href || (at > 0 && current.startsWith(`${href}/`));
  return (
    <ul className="flex flex-row flex-wrap gap-1 wide:flex-col">
      {links.map(({ href, label, count }, at) => (
        <li key={href} className="wide:w-full">
          {/* Not loaded ahead: once signed out they turn the visit away. */}
          <PageLink
            href={href}
            prefetch={false}
            aria-current={isOpen(href, at) ? "page" : undefined}
            className={LINK}
          >
            {label}
            {count ? <span className="ml-auto text-caption font-semibold">{count}</span> : null}
            <Pending />
          </PageLink>
        </li>
      ))}
    </ul>
  );
}

const CurrentList = (props: Pick<Props, "links">) => <List {...props} current={usePathname()} />;

export function WorkspaceNav({ label, links }: Props) {
  return (
    <nav aria-label={label}>
      <p className={`mb-3 text-eyebrow max-wide:sr-only ${EYEBROW_LOOK}`}>{label}</p>
      {/* Reading the current path can suspend; only the marking waits. */}
      <Suspense fallback={<List links={links} current="" />}>
        <CurrentList links={links} />
      </Suspense>
    </nav>
  );
}
