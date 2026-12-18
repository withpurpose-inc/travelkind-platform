import type { Metadata } from "next";
import { listAddress, criteriaAsked } from "@/features/admin-applications/address";
import { applicationColumns, rowsOf } from "@/features/admin-applications/columns";
import { adminApplicationsCopy as copy } from "@/features/admin-applications/copy";
import { ApplicationFilter } from "@/features/admin-applications/filter";
import { ListPage } from "@/features/directory/list-page";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostNames } from "@/server/placement-hosts";
import { pageAsked } from "@/server/search-params";
import { getServices } from "@/server/services";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: copy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Applications({ searchParams }: PageProps<"/admin/applications">) {
  const actor = await requireRole("admin", routes.adminApplications);
  const params = await searchParams;
  const criteria = criteriaAsked(params);
  const found = await getServices().applications.read.overview(
    actor,
    pageAsked(params.page),
    criteria,
  );
  const placements = found?.placements ?? [];
  const hosts = await hostNames(actor, placements);
  return (
    <ListPage
      title={copy.title}
      intro={copy.intro}
      none={Object.keys(criteria).length > 0 ? copy.noMatch : copy.none}
      found={found && { ...found.page, items: rowsOf(found.page.items) }}
      address={listAddress(criteria)}
      filter={<ApplicationFilter criteria={criteria} placements={placements} hosts={hosts} />}
      pager={copy.pager}
      columns={applicationColumns(hosts)}
    />
  );
}
