import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HostOverview } from "@/features/host/overview";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: AREAS.host_member.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function HostDashboard() {
  const actor = await requireRole("host_member", routes.host);
  const { organisations } = getServices();
  const own = await organisations.own(actor);
  if (own.outcome === "denied") notFound();
  const organisation = own.outcome === "found" ? own.organisation : undefined;
  const signature = organisation ? await organisations.signature(actor) : undefined;
  return <HostOverview organisation={organisation} signature={signature} />;
}
