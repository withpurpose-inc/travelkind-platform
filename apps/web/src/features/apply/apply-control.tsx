// The way from a placement's page to applying, worded for where they are with it.
// A visitor is sent to sign up first and comes back.
import { withNext } from "@/features/roles/landing";
import { applyAt, routes } from "@/features/site/routes";
import { ACTION_STYLE } from "@/ui/action-style";
import { PageLink } from "@/ui/page-link";
import type { Applying } from "./applying";
import { applyCopy } from "./copy";

const { control } = applyCopy;

const wordsFor = (applying: Applying) => {
  if (applying.as === "visitor" || applying.status === undefined) return control.apply;
  return applying.status === "draft" ? control.resume : control.view;
};

export function ApplyControl({ slug, applying }: Readonly<{ slug: string; applying: Applying }>) {
  const href = applying.as === "visitor" ? withNext(routes.signUp, applyAt(slug)) : applyAt(slug);
  return (
    <PageLink href={href} prefetch={false} className={`${ACTION_STYLE} w-full justify-center`}>
      {wordsFor(applying)}
    </PageLink>
  );
}
