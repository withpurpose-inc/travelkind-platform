import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { VolunteerOverview } from "@/features/volunteer/overview";
import { hasRole, requireRole } from "@/server/guard";
import { pageAsked } from "@/server/search-params";
import { getServices } from "@/server/services";
import { volunteerWorkspace } from "@/server/volunteer-workspace";

// The title too is only for a Volunteer: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("volunteer")) ? { title: AREAS.volunteer.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function VolunteerDashboard({ searchParams }: PageProps<"/volunteer">) {
  const actor = await requireRole("volunteer", routes.volunteer);
  const { page } = await searchParams;
  const asked = pageAsked(page);
  const { placements, forms, applications } = getServices();
  const form = await forms.form("placement");
  const { saved, counts } = await volunteerWorkspace(actor);
  const [list, latest, waiting] = await Promise.all([
    placements.bookmarks.list(actor, asked, form),
    applications.read.myApplications(actor, 1),
    // The latest that waits on them: it may be older than the latest changed.
    counts.selected
      ? applications.read.myApplications(actor, 1, { statuses: ["selected"] })
      : undefined,
  ]);
  if (!list || !latest) notFound();
  // Past the end, as after removing the last of a page.
  if (asked > 1 && list.items.length === 0) redirect(routes.volunteer);
  return (
    <VolunteerOverview
      form={form}
      list={list}
      saved={saved}
      counts={counts}
      latest={latest.items}
      selected={waiting?.items[0]}
    />
  );
}
