import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { VolunteerOverview } from "@/features/volunteer/overview";
import { hasRole, requireRole } from "@/server/guard";
import { pageAsked } from "@/server/search-params";
import { getServices } from "@/server/services";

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
  const { placements, forms } = getServices();
  const form = await forms.form("placement");
  const [list, saved] = await Promise.all([
    placements.bookmarks.list(actor, asked, form),
    placements.bookmarks.count(actor),
  ]);
  if (!list || saved === undefined) notFound();
  // Past the end, as after removing the last of a page.
  if (asked > 1 && list.items.length === 0) redirect(routes.volunteer);
  return <VolunteerOverview form={form} list={list} saved={saved} />;
}
