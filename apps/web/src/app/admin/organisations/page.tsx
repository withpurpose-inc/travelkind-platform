import { pageNumberOf, type Organisation } from "@travelkind/core";
import type { Metadata } from "next";
import { directoryCopy } from "@/features/directory/copy";
import { OrganisationStatusBadge } from "@/features/organisation/status-badge";
import { textOf } from "@/features/organisation/answer-text";
import { ListPage } from "@/features/directory/list-page";
import { organisationAt, routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { PageLink } from "@/ui/page-link";
import type { Column } from "@/ui/workspace/data-table";

const { organisations: words } = directoryCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: words.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

const COLUMNS: ReadonlyArray<Column<Organisation>> = [
  {
    heading: words.name,
    long: true,
    cell: ({ id, details }) => (
      <PageLink href={organisationAt(id)} className="tap-target text-link underline">
        {textOf(details.organisation_name) ?? words.unnamed}
      </PageLink>
    ),
  },
  {
    heading: words.country,
    long: true,
    cell: ({ details }) => textOf(details.country_or_region) ?? "—",
  },
  { heading: words.status, cell: ({ status }) => <OrganisationStatusBadge status={status} /> },
];

export default async function Organisations({ searchParams }: PageProps<"/admin/organisations">) {
  const actor = await requireRole("admin", routes.adminOrganisations);
  const { page: asked } = await searchParams;
  const page = pageNumberOf(typeof asked === "string" ? asked : undefined);
  const found = await getServices().directory.organisations.list(actor, page);
  return (
    <ListPage
      title={words.title}
      none={words.none}
      found={found}
      address={routes.adminOrganisations}
      pager={words.pager}
      columns={COLUMNS}
    />
  );
}
