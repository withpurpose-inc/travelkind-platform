// A step after the account entry: one panel under a heading, with a way back.
import type { ReactNode } from "react";
import { FreshOnReturn } from "@/ui/fresh-on-return";
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";

type Props = Readonly<{
  title: string;
  back: Readonly<{ href: string; label: string }>;
  children: ReactNode;
}>;

export function StepPanel({ title, back, children }: Props) {
  return (
    <div className="page-column max-w-152.5 py-7 wide:py-13">
      <PageLink href={back.href} className="tap-target mb-6 text-note text-link">
        {back.label}
      </PageLink>
      <SectionHeading level={1}>{title}</SectionHeading>
      <div className="rounded-card border border-line bg-raised p-6 wide:p-8">
        <FreshOnReturn>{children}</FreshOnReturn>
      </div>
    </div>
  );
}
