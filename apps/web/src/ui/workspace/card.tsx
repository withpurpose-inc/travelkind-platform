// A white panel that holds one thing, under its heading.
import { useId, type ReactNode } from "react";

// A panel's shape and ground, and how one looks at rest: for what is one without
// being this component. What lifts under the pointer brings its own shadow.
export const SURFACE = "rounded-panel border border-line bg-raised";
export const PANEL = `${SURFACE} shadow-card`;
// A panel with room around what it holds.
export const PADDED_PANEL = `p-6 ${PANEL}`;

type Props = Readonly<{
  title: string;
  // The heading's level: 3 where the card is within a titled part of the page.
  level?: 2 | 3;
  children: ReactNode;
}>;

export function Card({ title, level = 2, children }: Props) {
  const heading = useId();
  const Heading = `h${level}` as const;
  return (
    <section aria-labelledby={heading} className={`mb-4 ${PADDED_PANEL}`}>
      <Heading id={heading} className="mb-4 text-small font-semibold">
        {title}
      </Heading>
      {children}
    </section>
  );
}
