// Starts a new placement. A form, so that it works without scripts and a link
// followed or loaded ahead never makes one.
import { accountCopy } from "@/features/account/copy";
import { ACTION_STYLE } from "@/ui/action-style";
import { PendingButton } from "@/ui/form/pending-button";
import { placementsCopy } from "./copy";

export type CreateAction = () => Promise<void>;

export function CreatePlacement({ action }: Readonly<{ action: CreateAction }>) {
  return (
    <form action={action}>
      <PendingButton arrow pendingLabel={accountCopy.sending} className={ACTION_STYLE}>
        {placementsCopy.create}
      </PendingButton>
    </form>
  );
}
