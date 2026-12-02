// The first page of a role's area, until its dashboard is built.
import type { Role } from "@travelkind/core";
import type { Metadata } from "next";
import { hasRole, requireRole } from "@/server/guard";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { PageLink } from "@/ui/page-link";
import { AREA_PAGES, AREAS } from "./areas";
import { rolesCopy } from "./copy";

export function areaStart(role: Role) {
  const { home, eyebrow, title } = AREAS[role];
  // The title too is only for someone let in: a refused visitor is otherwise
  // sent it, and pages of records will name them there.
  async function generateMetadata(): Promise<Metadata> {
    return (await hasRole(role)) ? { title } : {};
  }
  const pages = AREA_PAGES[role];
  async function Page() {
    await requireRole(role, home);
    return (
      <section className="page-column py-12 wrap-anywhere wide:py-16">
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionHeading level={1}>{title}</SectionHeading>
        <p className="mb-6 max-w-152.5">{rolesCopy.dashboardBody}</p>
        {pages && (
          <ul className="flex flex-col gap-2">
            {pages.map(({ href, label }) => (
              <li key={href}>
                <PageLink href={href} className="tap-target text-link underline">
                  {label}
                </PageLink>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
  return { generateMetadata, Page };
}
