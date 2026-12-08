"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

// Whether the link around whatever asks is still on its way.
export { useLinkStatus } from "next/link";

type Navigation = Readonly<{ preventDefault: () => void }>;

const displayed = (element: Element | null): boolean =>
  !element || (getComputedStyle(element).display !== "none" && displayed(element.parentElement));

// Next keeps pages that were left in the document, hidden, so an id can occur
// more than once.
const displayedById = (id: string) =>
  [...document.querySelectorAll<HTMLElement>("[id]")].find(
    (element) => element.id === id && displayed(element),
  );

// Moves to a section as a browser does: scrolls to it and carries the keyboard
// there, so the next Tab continues from the section.
function goTo(hash: string): void {
  const target = displayedById(hash.slice(1));
  if (!target) return;
  // A part that is shut is opened, and the keyboard goes to what shuts it again.
  const summary =
    target instanceof HTMLDetailsElement ? target.querySelector("summary") : undefined;
  if (summary) (target as HTMLDetailsElement).open = true;
  else if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  (summary ?? target).focus({ preventScroll: true });
  target.scrollIntoView();
}

// Next's router does not scroll when a link leads where the page already is,
// never moves the keyboard to a section, and shows the wrong page on Back after
// a plain "#" link. These rules cover those cases.
export function followLink(href: string, navigation: Navigation): void {
  const here = window.location;
  const target = new URL(href, here.href);
  // A link without a query means the page itself, whatever query it carries now.
  const sameQuery = !target.search || target.search === here.search;
  const open = target.pathname === here.pathname && sameQuery;
  if (open && target.hash) {
    // The router records a new address. For the same one it has nothing to do.
    if (target.hash === here.hash) navigation.preventDefault();
    goTo(target.hash);
  } else if (open || target.hash) {
    // The open page again, or a section of another page: load it.
    navigation.preventDefault();
    here.assign(target.href);
  }
}

type Props = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & Readonly<{ href: string }>;

// Every link in the app.
export function PageLink({ href, ...props }: Props) {
  return <Link {...props} href={href} onNavigate={(navigation) => followLink(href, navigation)} />;
}
