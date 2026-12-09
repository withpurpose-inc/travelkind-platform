// A one-button form for a change to a record as it was shown: a change made
// since refuses it. A form, so that it works without scripts.
import { PendingButton } from "@/ui/form/pending-button";
import { FORM_CONTROL } from "./state";

export type VersionedAction = (form: FormData) => Promise<void>;

type Props = Readonly<{
  action: VersionedAction;
  recordVersion: number;
  className: string;
  pendingLabel: string;
  children: string;
}>;

export function VersionAction({ action, recordVersion, className, pendingLabel, children }: Props) {
  return (
    <form action={action}>
      <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      <PendingButton className={className} pendingLabel={pendingLabel}>
        {children}
      </PendingButton>
    </form>
  );
}
