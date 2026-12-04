// The versions of the conditions, and the means to make another the current one.
import type { ConditionsVersion } from "@travelkind/core";
import { accountCopy } from "@/features/account/copy";
import { conditionsCopy } from "@/features/conditions/copy";
import { formatDay } from "@/ui/day";
import { RowAction } from "@/ui/form/row-action";
import { DataTable, type Column } from "@/ui/workspace/data-table";
import { EmptyState } from "@/ui/workspace/empty-state";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { makeVersionCurrent } from "../actions";

const { list } = conditionsCopy.admin;

const COLUMNS: ReadonlyArray<Column<ConditionsVersion>> = [
  { heading: list.label, long: true, cell: ({ label }) => label },
  { heading: list.published, cell: ({ publishedAt }) => formatDay(publishedAt) },
  {
    heading: list.status,
    cell: ({ isCurrent }) => (
      <StatusBadge tone={isCurrent ? "positive" : "neutral"}>
        {isCurrent ? list.current : list.other}
      </StatusBadge>
    ),
  },
  {
    heading: list.choose,
    unseen: true,
    cell: ({ id, label, isCurrent }) =>
      !isCurrent && (
        <RowAction
          action={makeVersionCurrent}
          id={id}
          label={list.choosing(label)}
          pendingLabel={accountCopy.sending}
        >
          {list.choose}
        </RowAction>
      ),
  },
];

export function VersionList({
  versions,
}: Readonly<{ versions: ReadonlyArray<ConditionsVersion> }>) {
  if (versions.length === 0) return <EmptyState>{list.none}</EmptyState>;
  return <DataTable label={list.title} columns={COLUMNS} rows={versions} />;
}
