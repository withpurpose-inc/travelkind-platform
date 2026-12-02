// The invitations that were made, and the means to take back one that is open.
import type { ListedInvitation } from "@travelkind/core";
import { invitationsCopy } from "@/features/invitations/copy";
import { withdrawAnInvitation } from "../actions";

const { list } = invitationsCopy;
const DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function Row({ invitation }: Readonly<{ invitation: ListedInvitation }>) {
  const { id, email, createdAt, expiresAt, shownAs } = invitation;
  return (
    <tr className="border-t border-line align-top">
      <th scope="row" className="py-3 pr-4 text-left font-normal break-all">
        {email}
      </th>
      <td className="py-3 pr-4">{list.statuses[shownAs]}</td>
      <td className="py-3 pr-4">{DAY.format(createdAt)}</td>
      <td className="py-3 pr-4">{DAY.format(expiresAt)}</td>
      <td className="py-3">
        {shownAs === "pending" && (
          <form action={withdrawAnInvitation}>
            <input type="hidden" name="id" value={id} />
            <button
              type="submit"
              aria-label={list.withdrawing(email)}
              className="tap-target text-small text-link underline"
            >
              {list.withdraw}
            </button>
          </form>
        )}
      </td>
    </tr>
  );
}

export function InvitationList({
  invitations,
}: Readonly<{ invitations: ReadonlyArray<ListedInvitation> }>) {
  if (invitations.length === 0) return <p className="text-small">{list.none}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-small">
        <thead>
          <tr className="text-left text-note">
            <th scope="col" className="pb-2 pr-4 font-semibold">
              {list.address}
            </th>
            <th scope="col" className="pb-2 pr-4 font-semibold">
              {list.status}
            </th>
            <th scope="col" className="pb-2 pr-4 font-semibold">
              {list.sentOn}
            </th>
            <th scope="col" className="pb-2 pr-4 font-semibold">
              {list.until}
            </th>
            <th scope="col" className="pb-2">
              <span className="sr-only">{list.withdraw}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {invitations.map((invitation) => (
            <Row key={invitation.id} invitation={invitation} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
