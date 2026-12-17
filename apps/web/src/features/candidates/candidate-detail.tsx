// One candidate as their Host reads them: everything they wrote, with the
// decision, while there is one to make, and what has happened beside it.
import type { Candidate, Form } from "@travelkind/core";
import { applicationActivity } from "@/features/applications/activity";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { FormReview } from "@/features/forms/form-review";
import { headingOf } from "@/features/placements/names";
import { routes } from "@/features/site/routes";
import { AsideLayout } from "@/ui/aside-layout";
import { BackLink } from "@/ui/back-link";
import { HandoffLink } from "@/ui/handoff-link";
import { PADDED_PANEL } from "@/ui/surface";
import { Timeline } from "@/ui/timeline";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { candidatesCopy } from "./copy";
import { DecisionForm } from "./decision-form";
import type { DecisionAction } from "./decision-state";
import { nameOf, referenceFor } from "./names";

type Props = Readonly<{
  // The application form as this placement asks it.
  form: Form;
  candidate: Candidate;
  action: DecisionAction;
  sendingLabel: string;
}>;

function Beside({ candidate, action, sendingLabel }: Omit<Props, "form">) {
  const { application, contact, mayDecide } = candidate;
  const { decisionMessage, status, version } = application;
  const { contact: reach, decided, inactive, activity } = candidatesCopy;
  return (
    <aside className="grid h-fit gap-4 roomy:sticky roomy:top-6">
      <DecisionForm
        action={action}
        open={mayDecide}
        recordVersion={version}
        sendingLabel={sendingLabel}
      />
      {!mayDecide && status === "submitted" && <p className={PADDED_PANEL}>{inactive}</p>}
      {contact && (
        <div className={PADDED_PANEL}>
          <h2 className="mb-2 text-small font-semibold">{reach.title}</h2>
          <HandoffLink
            href={`mailto:${contact.email}`}
            className="tap-target text-small text-link underline"
          >
            {contact.email}
          </HandoffLink>
          <p className="mt-1 text-caption">{reach.note}</p>
        </div>
      )}
      {decisionMessage && (
        <div className={PADDED_PANEL}>
          <h2 className="mb-2 text-small font-semibold">{decided}</h2>
          <p className="text-note whitespace-pre-wrap">{decisionMessage}</p>
        </div>
      )}
      <Card title={activity.title}>
        <Timeline entries={applicationActivity(application, activity)} />
      </Card>
    </aside>
  );
}

export function CandidateDetail(props: Props) {
  const { form, candidate } = props;
  const { application, placement } = candidate;
  const { status } = candidatesCopy;
  return (
    <AsideLayout wide aside={<Beside {...props} />}>
      <BackLink href={routes.hostApplications}>{candidatesCopy.backToAll}</BackLink>
      <PageHeader
        eyebrow={headingOf(placement)}
        title={nameOf(application)}
        intro={referenceFor(application)}
        aside={
          <p>
            <ApplicationStatusBadge status={application.status} words={status} />
          </p>
        }
      />
      <FormReview form={form} answers={application.answers} titles={candidatesCopy.sections} />
    </AsideLayout>
  );
}
