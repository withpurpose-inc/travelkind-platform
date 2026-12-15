// What a form says is wrong with a field, and how the field points to it.
import { useId, type ReactNode } from "react";

// Names a form's message, and says which field it is about. The names are made
// up each time: pages that were left stay in the document, with fields of their
// own.
export function useFormFault<Field extends string>(error?: Field) {
  const id = useId();
  return { id, of: (field: Field) => (error === field ? id : undefined) };
}

// What a form tells of what went wrong: nothing when there is nothing to tell. It
// has a name when a field points to it, and none when it is about the form as a whole.
export function FaultMessage({ id, children }: Readonly<{ id?: string; children?: ReactNode }>) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mb-4 text-note font-semibold text-danger">
      {children}
    </p>
  );
}

// What marks a field as the one at fault: the name of the message saying why.
// A field is also described by its hint, where it has one.
export const faulty = (message?: string, hint?: string) => {
  const described = [message, hint].filter(Boolean).join(" ");
  return {
    ...(message === undefined ? {} : { "aria-invalid": true }),
    ...(described ? { "aria-describedby": described } : {}),
  };
};
