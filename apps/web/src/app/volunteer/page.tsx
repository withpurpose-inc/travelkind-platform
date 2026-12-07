import type { Metadata } from "next";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { VolunteerOverview } from "@/features/volunteer/overview";
import { hasRole, requireRole } from "@/server/guard";

// The title too is only for a Volunteer: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("volunteer")) ? { title: AREAS.volunteer.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function VolunteerDashboard() {
  await requireRole("volunteer", routes.volunteer);
  return <VolunteerOverview />;
}
