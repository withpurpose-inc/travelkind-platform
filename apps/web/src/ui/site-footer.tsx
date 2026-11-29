import { BrandLockup } from "./brand-lockup";
import { PageLink } from "./page-link";
import type { NavItem } from "./site-nav";

type Props = Readonly<{
  homeHref: string;
  homeLabel: string;
  note: string;
  label: string;
  items: ReadonlyArray<NavItem>;
}>;

export function SiteFooter({ homeHref, homeLabel, note, label, items }: Props) {
  return (
    <footer className="border-t border-line bg-raised py-9">
      <div className="page-column flex flex-col items-start gap-6 wide:flex-row wide:items-center wide:justify-between wide:gap-9">
        <BrandLockup href={homeHref} label={homeLabel} variant="footer" />
        <div>
          <p className="mb-2.5 text-caption">{note}</p>
          <nav aria-label={label}>
            {/* Links are 4px taller than the wireframe's, so rows sit 4px closer. */}
            <ul className="flex flex-wrap gap-x-4 gap-y-3 wide:gap-x-5.5 wide:gap-y-4.5">
              {items.map((item) => (
                <li key={item.href}>
                  <PageLink href={item.href} className="tap-target text-caption">
                    {item.label}
                  </PageLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
