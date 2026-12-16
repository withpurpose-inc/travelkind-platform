// The terms of a list, with what Admin can do to each.
import type { Term } from "@travelkind/core";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { formatDay } from "@/ui/day";
import { DataTable, type Column } from "@/ui/workspace/data-table";
import { EmptyState } from "@/ui/workspace/empty-state";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { RenameForm, StandingForm } from "./term-forms";

const { list } = taxonomyCopy.admin;

const COLUMNS: ReadonlyArray<Column<Term>> = [
  {
    heading: list.term,
    cell: (term) => <RenameForm term={term} />,
  },
  {
    heading: list.status,
    cell: ({ retired }) => (
      <StatusBadge tone={retired ? "neutral" : "positive"}>
        {retired ? list.retired : list.offered}
      </StatusBadge>
    ),
  },
  { heading: list.changed, cell: ({ updatedAt }) => formatDay(updatedAt) },
  {
    heading: list.actions,
    unseen: true,
    cell: (term) => <StandingForm term={term} />,
  },
];

export function TermList({
  label,
  terms,
}: Readonly<{ label: string; terms: ReadonlyArray<Term> }>) {
  if (terms.length === 0) return <EmptyState>{list.none}</EmptyState>;
  return <DataTable label={label} columns={COLUMNS} rows={terms} />;
}
