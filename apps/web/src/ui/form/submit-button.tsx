// A form's main button.
import type { ReactNode } from "react";
import { ACTION_STYLE } from "../action-style";
import { PendingButton } from "./pending-button";

type Props = Readonly<{ children: ReactNode; pendingLabel: string }>;

export function SubmitButton({ children, pendingLabel }: Props) {
  return (
    <PendingButton arrow pendingLabel={pendingLabel} className={`${ACTION_STYLE} w-full text-left`}>
      {children}
    </PendingButton>
  );
}
