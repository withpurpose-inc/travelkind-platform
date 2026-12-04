// A button on one record of a list. It sends the record's ID, and says while it
// is on its way.
import { QUIET_STYLE } from "../action-style";
import { PendingButton } from "./pending-button";

type Props = Readonly<{
  action: (data: FormData) => Promise<void>;
  id: string;
  // What the button says, and what it is called where one row's must be told from
  // another's.
  children: string;
  label: string;
  pendingLabel: string;
}>;

export function RowAction({ action, id, children, label, pendingLabel }: Props) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <PendingButton label={label} pendingLabel={pendingLabel} className={QUIET_STYLE}>
        {children}
      </PendingButton>
    </form>
  );
}
