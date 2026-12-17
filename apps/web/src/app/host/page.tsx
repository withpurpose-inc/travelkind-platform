import type { Metadata } from "next";
import { HostOverview } from "@/features/host/overview";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostWorkspace } from "@/server/host-workspace";
import { getServices } from "@/server/services";
import { createPlacement } from "./placements/actions";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: AREAS.host_member.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function HostDashboard() {
  const actor = await requireRole("host_member", routes.host);
  const { organisations, placements, applications } = getServices();
  const { organisation, counts, awaiting } = await hostWorkspace(actor);
  const signature = organisation ? await organisations.signature(actor) : undefined;
  const latest = counts ? await placements.listOwn(actor, 1) : undefined;
  const developing =
    counts && latest ? { counts, latest: latest.items, create: createPlacement } : undefined;
  // With no rows: the dashboard says how many, and leads to them.
  const candidates =
    awaiting === undefined ? [] : await applications.read.candidateGroups(actor, 0);
  return (
    <HostOverview
      organisation={organisation}
      signature={signature}
      developing={developing}
      candidates={candidates}
    />
  );
}
