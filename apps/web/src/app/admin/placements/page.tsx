import { pageNumberOf } from "@travelkind/core";
import type { Metadata } from "next";
import { ListPage } from "@/features/directory/list-page";
import { reviewCopy } from "@/features/placement-review/copy";
import { queueColumns } from "@/features/placement-review/queue-columns";
import { QueueFilter } from "@/features/placement-review/queue-filter";
import { queueStatusOf } from "@/features/placement-review/queue-status";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostNames } from "@/server/placement-hosts";
import { getServices } from "@/server/services";

const { queue } = reviewCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: queue.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function PlacementQueue({ searchParams }: PageProps<"/admin/placements">) {
  const actor = await requireRole("admin", routes.adminPlacements);
  const { page: asked, status: narrowed } = await searchParams;
  const page = pageNumberOf(typeof asked === "string" ? asked : undefined);
  const status = queueStatusOf(narrowed);
  const found = await getServices().placements.queue(actor, page, status);
  const hosts = await hostNames(actor, found?.items ?? []);
  return (
    <ListPage
      title={queue.title}
      intro={queue.intro}
      none={queue.none}
      found={found}
      address={status ? `${routes.adminPlacements}?status=${status}` : routes.adminPlacements}
      filter={<QueueFilter status={status} />}
      pager={queue.pager}
      columns={queueColumns(hosts)}
    />
  );
}
