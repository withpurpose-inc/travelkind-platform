// An application that has been sent: its reference, what was written, and where
// to go now.
import { applicationReference, type Application, type Form } from "@travelkind/core";
import { FormReview } from "@/features/forms/form-review";
import { routes, volunteerApplicationAt } from "@/features/site/routes";
import { ACTION_STYLE, SECONDARY_IN_ROW_STYLE } from "@/ui/action-style";
import { formatDay } from "@/ui/day";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { applyCopy } from "./copy";

const { sent } = applyCopy;

type Props = Readonly<{ form: Form; application: Application }>;

export function Sent({ form, application }: Props) {
  const { number, answers, submittedAt } = application;
  return (
    <>
      <section aria-labelledby="sent" className={`rise-in mb-4 ${PADDED_PANEL}`}>
        <h2 id="sent" className="mb-2 text-small font-semibold">
          {sent.heading}
        </h2>
        <p className="mb-1 text-note">
          <span className="font-semibold">{sent.reference}</span> · {applicationReference(number)}
        </p>
        {submittedAt && (
          <p className="mb-3 text-note">
            {sent.sentOn} <time dateTime={submittedAt.toISOString()}>{formatDay(submittedAt)}</time>
          </p>
        )}
        <p className="text-note whitespace-pre-line">{sent.body}</p>
      </section>
      <FormReview form={form} answers={answers} level={3} />
      <div className="flex flex-wrap gap-3">
        <PageLink
          href={volunteerApplicationAt(application.id)}
          prefetch={false}
          className={ACTION_STYLE}
        >
          {sent.view}
        </PageLink>
        <PageLink href={routes.volunteer} prefetch={false} className={SECONDARY_IN_ROW_STYLE}>
          {sent.dashboard}
        </PageLink>
        <PageLink href={routes.placements} className={SECONDARY_IN_ROW_STYLE}>
          {sent.another}
        </PageLink>
      </div>
    </>
  );
}
