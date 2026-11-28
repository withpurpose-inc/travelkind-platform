import type { ReactNode } from "react";

type Props = Readonly<{ children: ReactNode; level?: 1 | 2; id?: string }>;

// The heading of a page section.
export function SectionHeading({ children, level = 2, id }: Props) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <Heading
      id={id}
      className="mb-6 text-heading-narrow font-medium leading-heading tracking-heading wide:text-heading"
    >
      {children}
    </Heading>
  );
}
