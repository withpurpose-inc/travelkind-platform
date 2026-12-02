// What a sign-in form is told: that something is wrong.
import { accountCopy } from "@/features/account/copy";
import type { FormError } from "@/features/account/form-state";
import { FaultMessage } from "@/ui/form/fault";

export function ErrorMessage({ id, error }: Readonly<{ id: string; error?: FormError }>) {
  return <FaultMessage id={id}>{error && accountCopy.errors[error]}</FaultMessage>;
}
