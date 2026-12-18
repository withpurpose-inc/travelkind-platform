// What Admin's list says of each application: which it is, whose, to whom and
// where it stands.
import type { ListedApplication } from "@travelkind/core";
import { nameOf, referenceFor } from "@/features/applications/names";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { directoryCopy } from "@/features/directory/copy";
import { titleOf } from "@/features/placements/names";
import { adminApplicationAt } from "@/features/site/routes";
import { formatDay } from "@/ui/day";
import { PageLink } from "@/ui/page-link";
import type { Column } from "@/ui/workspace/data-table";
import { adminApplicationsCopy } from "./copy";

const { columns, status } = adminApplicationsCopy;

export type ApplicationRow = ListedApplication & Readonly<{ id: string }>;

export const rowsOf = (listed: ReadonlyArray<ListedApplication>): ReadonlyArray<ApplicationRow> =>
  listed.map((each) => ({ ...each, id: each.application.id }));

// `hosts` names each organisation by its ID.
export const applicationColumns = (
  hosts: ReadonlyMap<string, string>,
): ReadonlyArray<Column<ApplicationRow>> => [
  {
    heading: columns.application,
    long: true,
    cell: ({ application, placement }) => (
      <PageLink
        href={adminApplicationAt(application.id)}
        prefetch={false}
        className="tap-target text-link underline"
      >
        {referenceFor(application)} · {titleOf(placement.answers)}
      </PageLink>
    ),
  },
  { heading: columns.volunteer, long: true, cell: ({ application }) => nameOf(application) },
  {
    heading: columns.host,
    long: true,
    cell: ({ placement }) =>
      hosts.get(placement.organisationId) ?? directoryCopy.organisations.unnamed,
  },
  {
    heading: columns.sent,
    // Every one listed was sent.
    cell: ({ application }) => application.submittedAt && formatDay(application.submittedAt),
  },
  {
    heading: columns.status,
    cell: ({ application }) => (
      <ApplicationStatusBadge status={application.status} words={status} />
    ),
  },
];
