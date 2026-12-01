// A form's button, which says that the form is on its way and takes no second
// sending meanwhile.
"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { accountCopy } from "@/features/account/copy";

type Props = Readonly<{
  className: string;
  children: ReactNode;
  // Shown after the words, sending or not, and read out to nobody.
  arrow?: boolean;
}>;

export function PendingButton({ className, children, arrow = false }: Props) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      <span>{pending ? accountCopy.sending : children}</span>
      {arrow && <span aria-hidden="true">→</span>}
    </button>
  );
}
