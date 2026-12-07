// The two-column account entry of the wireframe: what the account is for beside
// the form that opens it.
import type { ReactNode } from "react";
import { accountCopy } from "@/features/account/copy";
import { routes } from "@/features/site/routes";
import { BackLink } from "@/ui/back-link";
import { Eyebrow } from "@/ui/eyebrow";
import { FreshOnReturn } from "@/ui/fresh-on-return";
import { StackedLines } from "@/ui/stacked-lines";
import { PANEL } from "@/ui/surface";
import { PlatformRoles } from "./platform-roles";

export function AccountEntry({ children }: Readonly<{ children: ReactNode }>) {
  const { back, eyebrow, titleLines, intro, noteTitle, note, noteSmall } = accountCopy.context;
  // Columns of no least width, and words that may break: with large text on a
  // narrow screen the longest words would otherwise widen the page.
  return (
    <div className="page-column grid grid-cols-1 items-start gap-7 py-7 wrap-anywhere wide:grid-cols-2 wide:gap-20 wide:pt-13 wide:pb-18">
      <div>
        <BackLink href={routes.home}>{back}</BackLink>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mb-6 text-page-title-narrow font-medium leading-heading tracking-heading wide:text-page-title">
          <StackedLines lines={titleLines} />
        </h1>
        <p className="max-w-102.5">{intro}</p>
        <div className="mt-8 hidden border-t border-line pt-6 wide:block">
          <h2 className="mb-3 text-step font-medium">{noteTitle}</h2>
          <p className="mb-3 max-w-102.5 text-small">{note}</p>
          <p className="max-w-102.5 text-caption">{noteSmall}</p>
        </div>
      </div>
      <div className={`rise-in p-6 wide:p-8 ${PANEL}`}>
        <FreshOnReturn>{children}</FreshOnReturn>
        <PlatformRoles />
      </div>
    </div>
  );
}
