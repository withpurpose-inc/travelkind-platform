// A step after the account entry: one panel under a heading, with a way back.
import type { ReactNode } from "react";
import { BackLink } from "@/ui/back-link";
import { CentredPanel } from "@/ui/centred-panel";
import { FreshOnReturn } from "@/ui/fresh-on-return";

type Props = Readonly<{
  title: string;
  back: Readonly<{ href: string; label: string }>;
  children: ReactNode;
}>;

export function StepPanel({ title, back, children }: Props) {
  return (
    <CentredPanel title={title} before={<BackLink href={back.href}>{back.label}</BackLink>}>
      <FreshOnReturn>{children}</FreshOnReturn>
    </CentredPanel>
  );
}
