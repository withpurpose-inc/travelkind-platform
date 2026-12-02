// A sign-in form's main button.
import type { ReactNode } from "react";
import { accountCopy } from "@/features/account/copy";
import { SubmitButton as FormSubmitButton } from "@/ui/form/submit-button";

export function SubmitButton({ children }: Readonly<{ children: ReactNode }>) {
  return <FormSubmitButton pendingLabel={accountCopy.sending}>{children}</FormSubmitButton>;
}
