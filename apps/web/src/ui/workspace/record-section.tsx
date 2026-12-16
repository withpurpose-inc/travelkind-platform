// A titled part of a workspace page.
import { useId, type ReactNode } from "react";

type Props = Readonly<{
  title: string;
  note?: string;
  // For a link to this part of the page.
  id?: string;
  children: ReactNode;
}>;

export function RecordSection({ title, note, id, children }: Props) {
  const heading = useId();
  return (
    <section id={id} aria-labelledby={heading} className="rise-in mt-10 scroll-mt-6">
      <h2 id={heading} className="mb-4 text-lead font-medium tracking-subheading">
        {title}
      </h2>
      {children}
      {note && <p className="mt-3 text-caption">{note}</p>}
    </section>
  );
}
