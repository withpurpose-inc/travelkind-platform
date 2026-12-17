import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { totalOf } from "@/features/applications/totals";
import { ApplicationRows } from "@/features/my-applications/application-rows";
import { myApplicationsCopy as copy } from "@/features/my-applications/copy";
import { routes } from "@/features/site/routes";
import { VolunteerFrame } from "@/features/volunteer/volunteer-frame";
import { hasRole, requireRole } from "@/server/guard";
import { pageAsked } from "@/server/search-params";
import { getServices } from "@/server/services";
import { volunteerWorkspace } from "@/server/volunteer-workspace";
import { Pager, pagesOf } from "@/ui/pager";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";

// The title too is only for a Volunteer: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("volunteer")) ? { title: copy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function MyApplications({
  searchParams,
}: PageProps<"/volunteer/applications">) {
  const actor = await requireRole("volunteer", routes.volunteerApplications);
  const asked = pageAsked((await searchParams).page);
  const { saved, counts } = await volunteerWorkspace(actor);
  const list = await getServices().applications.read.myApplications(actor, asked);
  if (!list) notFound();
  // Past the end, as after discarding the last of a page.
  if (asked > 1 && list.items.length === 0) redirect(routes.volunteerApplications);
  return (
    <VolunteerFrame saved={saved} applications={totalOf(counts)}>
      <PageHeader eyebrow={copy.eyebrow} title={copy.title} />
      {list.items.length === 0 ? (
        <EmptyState>{copy.none}</EmptyState>
      ) : (
        <ApplicationRows applications={list.items} />
      )}
      <Pager
        label={copy.pager.label}
        page={list.page}
        hasMore={list.hasMore}
        hrefFor={pagesOf(routes.volunteerApplications)}
        words={copy.pager}
      />
    </VolunteerFrame>
  );
}
