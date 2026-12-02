// A form's button, which says that the form is on its way and takes no second
// sending meanwhile.
"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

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
}>;

export function PendingButton({
  className,
  children,
  pendingLabel,
  arrow = false,
  name,
  value,
}: Props) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={className}>
      <span>{pending ? pendingLabel : children}</span>
      {arrow && <span aria-hidden="true">→</span>}
    </button>
  );
}
