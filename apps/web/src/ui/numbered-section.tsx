// One of the things to do on a page, in order, under its number.
import { useId, type ReactNode } from "react";
import { StepMark } from "./step-mark";

type Props = Readonly<{ number: number; title: string; children: ReactNode }>;

export function NumberedSection({ number, title, children }: Props) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="mb-8 last:mb-0">
      <h2 id={heading} className="mb-3 flex items-center gap-3 text-small font-semibold">
        <StepMark state="current">{number}</StepMark>
        <span className="min-w-0">{title}</span>
      </h2>
      {children}
    </section>
  );
}
