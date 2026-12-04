// A titled part of a workspace page.
import { useId, type ReactNode } from "react";

type Props = Readonly<{ title: string; note?: string; children: ReactNode }>;

export function RecordSection({ title, note, children }: Props) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="rise-in mt-10">
      <h2 id={heading} className="mb-4 text-lead font-medium tracking-subheading">
        {title}
      </h2>
      {children}
      {note && <p className="mt-3 text-caption">{note}</p>}
    </section>
  );
}
