// A page that is one thing: a panel in the middle, under its heading.
import type { ReactNode } from "react";
import { SectionHeading } from "./section-heading";
import { PANEL } from "./surface";

type Props = Readonly<{
  title: string;
  // Shown over the panel, such as the way back.
  before?: ReactNode;
  children: ReactNode;
}>;

export function CentredPanel({ title, before, children }: Props) {
  return (
    <div className="page-column max-w-152.5 py-8 wrap-anywhere wide:py-14">
      {before}
      <section className={`rise-in p-6 wide:p-8 ${PANEL}`}>
        <SectionHeading level={1}>{title}</SectionHeading>
        {children}
      </section>
    </div>
  );
}
