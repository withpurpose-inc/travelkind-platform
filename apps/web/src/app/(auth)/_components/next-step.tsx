// What happens once a form is sent.
import type { ReactNode } from "react";
import { accountCopy } from "@/features/account/copy";

export function NextStep({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mt-6 bg-sunken p-4.5">
      <p className="mb-2 text-eyebrow font-semibold uppercase tracking-eyebrow text-link">
        {accountCopy.nextTitle}
      </p>
      {children}
    </div>
  );
}
