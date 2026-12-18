// Who reads something, said beside it: what is written to be kept apart is told
// apart.
import type { ReactNode } from "react";

const LOOKS = {
  private: "bg-status-attention text-status-attention-ink",
  shared: "bg-accent text-link",
} as const;

export function Audience({
  tone,
  children,
}: Readonly<{ tone: keyof typeof LOOKS; children: ReactNode }>) {
  return (
    <span className={`w-fit rounded-pill px-2.5 py-0.5 text-caption font-semibold ${LOOKS[tone]}`}>
      {children}
    </span>
  );
}
