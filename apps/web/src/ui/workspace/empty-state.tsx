// What stands where there is nothing yet.
import type { ReactNode } from "react";

export function EmptyState({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="rounded-panel border border-dashed border-line-strong bg-raised p-6 text-note">
      {children}
    </div>
  );
}
