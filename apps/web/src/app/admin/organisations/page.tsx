import { pageNumberOf } from "@travelkind/core";
import type { Metadata } from "next";
import { directoryCopy } from "@/features/directory/copy";
import { ListPage } from "@/features/directory/list-page";
import { organisationAt, routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { PageLink } from "@/ui/page-link";

const { organisations: words } = directoryCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: words.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

const text = (answer: unknown) => (typeof answer === "string" ? answer : undefined);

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
    >
      {(items) => (
        <table className="w-full text-small">
          <thead>
            <tr className="text-left text-note">
              <th scope="col" className="pb-2 pr-4 font-semibold">
                {words.name}
              </th>
              <th scope="col" className="pb-2 pr-4 font-semibold">
                {words.country}
              </th>
              <th scope="col" className="pb-2 font-semibold">
                {words.status}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ id, status, details }) => (
              <tr key={id} className="border-t border-line align-top">
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <PageLink href={organisationAt(id)} className="text-link underline">
                    {text(details.organisation_name) ?? words.unnamed}
                  </PageLink>
                </th>
                <td className="py-3 pr-4">{text(details.country_or_region) ?? "—"}</td>
                <td className="py-3">{words.statuses[status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ListPage>
  );
}
