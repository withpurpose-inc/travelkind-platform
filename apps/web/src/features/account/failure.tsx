// Shown in place of an account page, or a page of a role's area, that failed. A
// form whose action has since moved asks to be loaded again (docs/02, ADR-09):
// that is expected after a release, and isn't reported.
"use client";

import { unstable_isUnrecognizedActionError } from "next/navigation";
import { PageFailure } from "@/features/site/page-failure";
import { ACTION_STYLE } from "@/ui/action-style";
import { SectionHeading } from "@/ui/section-heading";
import { accountCopy } from "./copy";

export function AccountFailure({ error }: Readonly<{ error: Error }>) {
  if (!unstable_isUnrecognizedActionError(error)) return <PageFailure error={error} />;
  const { title, body, reload } = accountCopy.stale;
  return (
    <section className="page-column py-12 wide:py-16">
      <SectionHeading level={1}>{title}</SectionHeading>
      <p className="mb-6 max-w-152.5">{body}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={`${ACTION_STYLE} wide:inline-flex`}
      >
        {reload}
      </button>
    </section>
  );
}
