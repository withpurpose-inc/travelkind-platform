// Every fee setting, with which is asked now and which are still to come.
import { formatAmount, type FeeRow, type FeeStanding } from "@travelkind/core";
import { feesCopy } from "@/features/fees/copy";
import { formatDay } from "@/ui/day";
import { DataTable, type Column } from "@/ui/workspace/data-table";
import { EmptyState } from "@/ui/workspace/empty-state";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";

const { list } = feesCopy.admin;

const STANDINGS: Readonly<Record<FeeStanding, Readonly<{ label: string; tone: Tone }>>> = {
  current: { label: list.current, tone: "positive" },
  scheduled: { label: list.scheduled, tone: "progress" },
  superseded: { label: list.superseded, tone: "neutral" },
};

// A row names itself by the setting, which the table keys rows on.
type Row = FeeRow & Readonly<{ id: string }>;

const COLUMNS: ReadonlyArray<Column<Row>> = [
  {
    heading: list.amount,
    cell: ({ setting }) => formatAmount(setting.amountMinor, setting.currency),
  },
  {
    heading: list.due,
    cell: ({ setting: { daysAfterCommitment: days } }) =>
      days === 0 ? list.straightAway : list.afterDays(days),
  },
  { heading: list.from, cell: ({ setting }) => formatDay(setting.effectiveFrom) },
  {
    heading: list.status,
    cell: ({ standing }) => (
      <StatusBadge tone={STANDINGS[standing].tone}>{STANDINGS[standing].label}</StatusBadge>
    ),
  },
];

export function FeeList({ rows }: Readonly<{ rows: ReadonlyArray<FeeRow> }>) {
  if (rows.length === 0) return <EmptyState>{list.none}</EmptyState>;
  return (
    <DataTable
      label={list.title}
      columns={COLUMNS}
      rows={rows.map((row) => ({ ...row, id: row.setting.id }))}
    />
  );
}
