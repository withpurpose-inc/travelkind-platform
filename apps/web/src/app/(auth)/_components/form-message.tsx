// What a form is told: that something is wrong, or that something was done.
import { useId } from "react";
import type { FormError } from "@/features/account/form-state";
import { accountCopy } from "@/features/account/copy";

// Names a form's message, and says which field it is about. The names are made
// up each time: pages that were left stay in the document, with fields of their
// own.
export function useFormFault(error?: FormError) {
  const id = useId();
  return { id, of: (field: FormError) => (error === field ? id : undefined) };
}

export function ErrorMessage({ id, error }: Readonly<{ id: string; error?: FormError }>) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="mb-4 text-note font-semibold text-danger">
      {accountCopy.errors[error]}
    </p>
  );
}

// What marks a field as the one at fault: the name of the message saying why.
export const faulty = (message?: string) =>
  message === undefined ? {} : { "aria-invalid": true, "aria-describedby": message };
