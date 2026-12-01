// A form's main button.
import type { ReactNode } from "react";
import { ACTION_STYLE } from "@/ui/action-style";
import { PendingButton } from "./pending-button";

export function SubmitButton({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <PendingButton arrow className={`${ACTION_STYLE} w-full text-left`}>
      {children}
    </PendingButton>
  );
}
