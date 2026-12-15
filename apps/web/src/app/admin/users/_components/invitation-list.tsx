// The invitations that were made, and the means to take back one that is open.
import type { ListedInvitation } from "@travelkind/core";
import { accountCopy } from "@/features/account/copy";
import { invitationsCopy } from "@/features/invitations/copy";
import { formatDay } from "@/ui/day";
import { RowAction } from "@/ui/form/row-action";
import { DataTable, type Column } from "@/ui/workspace/data-table";
import { EmptyState } from "@/ui/workspace/empty-state";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";
import { withdrawAnInvitation } from "../actions";

const { list } = invitationsCopy;

const TONES: Readonly<Record<ListedInvitation["shownAs"], Tone>> = {
  pending: "attention",
  accepted: "positive",
  expired: "neutral",
  withdrawn: "neutral",
};

const COLUMNS: ReadonlyArray<Column<ListedInvitation>> = [
  { heading: list.address, long: true, cell: ({ email }) => email },
  {
    heading: list.status,
    cell: ({ shownAs }) => (
      <StatusBadge tone={TONES[shownAs]}>{list.statuses[shownAs]}</StatusBadge>
    ),
  },
  { heading: list.sentOn, cell: ({ createdAt }) => formatDay(createdAt) },
  { heading: list.until, cell: ({ expiresAt }) => formatDay(expiresAt) },
  {
    heading: list.withdraw,
    unseen: true,
    cell: ({ id, email, shownAs }) =>
      shownAs === "pending" && (
        <RowAction
          action={withdrawAnInvitation}
          id={id}
          label={list.withdrawing(email)}
          pendingLabel={accountCopy.sending}
        >
          {list.withdraw}
        </RowAction>
      ),
  },
];

export function InvitationList({
  invitations,
}: Readonly<{ invitations: ReadonlyArray<ListedInvitation> }>) {
  if (invitations.length === 0) return <EmptyState>{list.none}</EmptyState>;
  return <DataTable label={invitationsCopy.list.title} columns={COLUMNS} rows={invitations} />;
}
