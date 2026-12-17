// A form's button, which says that the form is on its way and takes no second
// sending meanwhile.
"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Spinner } from "../spinner";

type Props = Readonly<{
  className: string;
  children: ReactNode;
  // What it says while the form is on its way.
  pendingLabel: string;
  // Shown after the words, sending or not, and read out to nobody.
  arrow?: boolean;
  // Sent with the form when this is the button that sent it.
  name?: string;
  value?: string;
  // What it is called, where its words alone do not say which it is.
  label?: string;
  // Not yet to be sent, whatever the form is doing.
  disabled?: boolean;
}>;

export function PendingButton({
  className,
  children,
  pendingLabel,
  arrow = false,
  name,
  value,
  label,
  disabled = false,
}: Props) {
  const { pending: sending, data } = useFormStatus();
  // Of several named buttons, only the one that sent the form says it is sending.
  const pending = sending && (name === undefined || !data || data.get(name) === value);
  return (
    <button
      type="submit"
      name={name}
      value={value}
      // On its way it is called by what it says, so that this is heard.
      aria-label={pending ? undefined : label}
      disabled={sending || disabled}
      className={className}
    >
      <span className="inline-flex items-center gap-2">
        {pending && <Spinner />}
        {pending ? pendingLabel : children}
      </span>
      {arrow && <span aria-hidden="true">→</span>}
    </button>
  );
}
