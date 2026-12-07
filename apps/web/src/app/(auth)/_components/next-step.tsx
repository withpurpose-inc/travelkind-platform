// What happens once a form is sent.
import type { ReactNode } from "react";
import { accountCopy } from "@/features/account/copy";
import { EYEBROW_LOOK } from "@/ui/eyebrow";

export function NextStep({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mt-6 rounded-control bg-sunken p-4.5">
      <p className={`mb-2 text-eyebrow ${EYEBROW_LOOK}`}>{accountCopy.nextTitle}</p>
      {children}
    </div>
  );
}
