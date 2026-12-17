// One of a Volunteer's applications: where it stands, what there is to decide,
// and what they wrote.
import { applicationReference, type Form, type MyApplication } from "@travelkind/core";
import { ActivityCard } from "@/features/applications/activity-card";
import { DecisionMessage } from "@/features/applications/decision-message";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { FormReview } from "@/features/forms/form-review";
import { titleOf } from "@/features/placements/names";
import { publicPlacementAt, routes } from "@/features/site/routes";
import { SECONDARY_IN_ROW_STYLE } from "@/ui/action-style";
import { AsideLayout } from "@/ui/aside-layout";
import { BackLink } from "@/ui/back-link";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { PageHeader } from "@/ui/workspace/page-header";
import { AnswerForm } from "./answer-form";
import type { AnswerAction } from "./answer-state";
import { myApplicationsCopy as copy } from "./copy";
import { Fee } from "./fee";
import { Stages } from "./stages";

type Props = Readonly<{
  // The application form as this placement asked it.
  form: Form;
  read: MyApplication;
  action: AnswerAction;
}>;

export function ApplicationDetail({ form, read, action }: Props) {
  const { application, placement, offer, may } = read;
  const { status, number, decisionMessage, version, answers } = application;
  const activity = (
    <aside className="h-fit roomy:sticky roomy:top-6">
      <ActivityCard application={application} words={copy.activity} />
    </aside>
  );
  return (
    <AsideLayout wide aside={application.submittedAt && activity}>
      <BackLink href={routes.volunteerApplications}>{copy.back}</BackLink>
      <PageHeader
        eyebrow={copy.eyebrow}
        title={titleOf(placement.answers)}
        intro={`${copy.reference} · ${applicationReference(number)}`}
        aside={
          <p>
            <ApplicationStatusBadge status={status} words={copy.status} />
          </p>
        }
      />
      <Stages status={status} />
      <p className="mb-4 text-small">{copy.explained[status]}</p>
      {decisionMessage && (
        <DecisionMessage title={copy.message} message={decisionMessage} className="mb-4" />
      )}
      <Fee read={read} />
      {/* Before the answer: it is what they decide about. */}
      <p className="mb-4">
        {placement.slug === undefined ? (
          <span className="text-note font-semibold">{copy.placement.gone}</span>
        ) : (
          <PageLink href={publicPlacementAt(placement.slug)} className={SECONDARY_IN_ROW_STYLE}>
            {copy.placement.view}
          </PageLink>
        )}
      </p>
      <AnswerForm
        action={action}
        may={may}
        feeSettingId={offer?.feeSettingId}
        recordVersion={version}
      />
      <FormReview form={form} answers={answers} />
      <div className="flex flex-wrap gap-3">
        <PageLink href={routes.volunteer} prefetch={false} className={SECONDARY_IN_ROW_STYLE}>
          {copy.dashboard}
        </PageLink>
        <PageLink href={routes.placements} className={SECONDARY_IN_ROW_STYLE}>
          {copy.another}
        </PageLink>
      </div>
    </AsideLayout>
  );
}
