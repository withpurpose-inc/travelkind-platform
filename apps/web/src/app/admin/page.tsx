import type { Metadata } from "next";
import { AdminOverview } from "@/features/admin/overview";
import { totalOf } from "@/features/applications/totals";
import { totalsOf } from "@/features/placements/totals";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostNames } from "@/server/placement-hosts";
import { getServices } from "@/server/services";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: AREAS.admin.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function AdminHome() {
  const actor = await requireRole("admin", routes.admin);
  const { organisations } = getServices().directory;
  const [counts, newest, queue, conditions, fee, sent, applied] = await Promise.all([
    organisations.counts(actor),
    organisations.list(actor, 1),
    getServices().placements.countQueue(actor),
    getServices().organisations.conditions.current(actor),
    getServices().fees.current(actor),
    getServices().applications.read.countOverview(actor),
    getServices().applications.read.overview(actor, 1),
  ]);
  // All are answered to an Admin, which the line above has made sure of.
  const refused = conditions.outcome === "denied" || fee.outcome === "denied";
  if (!counts || !newest || !queue || !sent || !applied || refused) {
    throw new Error("The overview was refused to an Admin");
  }
  const hosts = await hostNames(actor, applied.placements);
  return (
    <AdminOverview
      counts={counts}
      organisations={newest.items}
      awaiting={totalsOf(queue).awaiting}
      signable={conditions.outcome === "current"}
      feeSet={fee.outcome === "current"}
      applications={{ total: totalOf(sent), latest: applied.page.items, hosts }}
    />
  );
}
