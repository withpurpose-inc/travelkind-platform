"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, type ReactNode } from "react";
import { WIDE_QUERY } from "./breakpoint";
import { PageLink } from "./page-link";

export type NavItem = Readonly<{
  href: string;
  label: string;
  emphasis?: boolean;
  // False for a page that is not the same for everyone, or not for everyone.
  prefetch?: false;
}>;
export type NavProps = Readonly<{
  items: ReadonlyArray<NavItem>;
  label: string;
  menuLabel: string;
  closeLabel: string;
  // Anything else the menu offers, after its links.
  children?: ReactNode;
}>;

// Below the wide breakpoint the links sit in a popover menu. The browser opens
// and closes it without script. Script also closes it after a link is followed,
// and when the screen becomes wide, where an open popover would cover the page.
// Does nothing where popovers are not supported.
const close = (menu: HTMLElement | null) => menu?.togglePopover?.(false);

const MENU = [
  // The browser colours popovers itself.
  "text-ink",
  // Open menu on narrow screens: a panel over the top of the page, so it never
  // half-covers the header whatever its height.
  "max-wide:inset-x-4 max-wide:top-4 max-wide:bottom-auto max-wide:m-0 max-wide:w-auto",
  "max-wide:rounded-card max-wide:border max-wide:border-line max-wide:bg-raised",
  "max-wide:p-3 max-wide:shadow-overlay",
  // Wide screens: undo the browser's popover styling and show the links in a row.
  // The offsets only matter to a menu left open without script: it then sits
  // where the row normally is, under the brand on a mid-width screen.
  "wide:static wide:top-24 wide:right-auto wide:bottom-auto wide:left-8",
  "wide:m-0 wide:flex wide:h-auto wide:w-auto wide:flex-wrap wide:items-center",
  "wide:gap-4.5 wide:overflow-visible roomy:gap-5.5",
  "wide:border-0 wide:bg-transparent wide:p-0",
].join(" ");

const LINK = [
  "tap-target text-small",
  "aria-[current=page]:text-link aria-[current=page]:underline",
  "aria-[current=page]:underline-offset-5",
].join(" ");

const EMPHASIS = [
  "gap-1 rounded-control border border-line-strong px-3 wide:px-5.5 wide:py-3.25",
  "font-semibold text-secondary hover:bg-accent",
].join(" ");

// A button among the links.
export const NAV_BUTTON = `${LINK} ${EMPHASIS} cursor-pointer justify-center`;

// The Menu and Close buttons, which exist only below the wide breakpoint.
const TOGGLE = `${NAV_BUTTON} wide:hidden`;

type ListProps = Pick<NavProps, "items"> &
  Readonly<{ current: string | null; onFollow: () => void }>;

function NavList({ items, current, onFollow }: ListProps) {
  return (
    <ul className="flex flex-col gap-1 wide:flex-row wide:flex-wrap wide:items-center wide:gap-4.5 roomy:gap-5.5">
      {items.map((item) => (
        <li key={item.href}>
          <PageLink
            href={item.href}
            prefetch={item.prefetch}
            onClick={onFollow}
            aria-current={item.href === current ? "page" : undefined}
            className={item.emphasis ? `${LINK} ${EMPHASIS}` : LINK}
          >
            {item.label}
            {item.emphasis && <span aria-hidden="true">↗</span>}
          </PageLink>
        </li>
      ))}
    </ul>
  );
}

function CurrentNavList(props: Omit<ListProps, "current">) {
  return <NavList {...props} current={usePathname()} />;
}

export function SiteNav({ items, label, menuLabel, closeLabel, children }: NavProps) {
  const menuId = useId();
  const menu = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = menu.current;
    const wide = window.matchMedia(WIDE_QUERY);
    const closeWhenWide = () => {
      if (wide.matches) close(element);
    };
    wide.addEventListener("change", closeWhenWide);
    return () => wide.removeEventListener("change", closeWhenWide);
  }, []);

  const list = { items, onFollow: () => close(menu.current) };

  return (
    <>
      <button type="button" popoverTarget={menuId} className={TOGGLE}>
        {menuLabel}
      </button>
      <nav ref={menu} id={menuId} popover="auto" aria-label={label} className={MENU}>
        <button
          type="button"
          popoverTarget={menuId}
          popoverTargetAction="hide"
          className={`${TOGGLE} mb-2 w-full`}
        >
          {closeLabel}
        </button>
        {/* Reading the current path can suspend on routes with unknown parameters,
            and a large page's waiting parts arrive after the rest. Only the list
            waits: a menu replaced then would close on a reader who had opened it. */}
        <Suspense fallback={<NavList {...list} current={null} />}>
          <CurrentNavList {...list} />
        </Suspense>
        {children}
      </nav>
    </>
  );
}
