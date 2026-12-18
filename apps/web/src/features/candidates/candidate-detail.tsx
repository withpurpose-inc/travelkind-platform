// One candidate as their Host reads them: everything they wrote, with the
// decision, while there is one to make, and what has happened beside it.
import type { Candidate, Form } from "@travelkind/core";
import { nameOf, referenceFor } from "@/features/applications/names";
import { ReaderRecord } from "@/features/applications/reader-record";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { FormReview } from "@/features/forms/form-review";
import { headingOf } from "@/features/placements/names";
import { routes } from "@/features/site/routes";
import { AsideLayout } from "@/ui/aside-layout";
import { BackLink } from "@/ui/back-link";
import { PADDED_PANEL } from "@/ui/surface";
import { PageHeader } from "@/ui/workspace/page-header";
import { candidatesCopy } from "./copy";
import { DecisionForm } from "./decision-form";
import type { DecisionAction } from "./decision-state";

type Props = Readonly<{
  // The application form as this placement asks it.
  form: Form;
  candidate: Candidate;
  action: DecisionAction;
  sendingLabel: string;
}>;

function Beside({ candidate, action, sendingLabel }: Omit<Props, "form">) {
  const { application, contact, mayDecide } = candidate;
  const { status, version } = application;
  const { inactive } = candidatesCopy;
  return (
    <aside className="grid h-fit gap-4 roomy:sticky roomy:top-6">
      <DecisionForm
        action={action}
        open={mayDecide}
        recordVersion={version}
        sendingLabel={sendingLabel}
      />
      {!mayDecide && status === "submitted" && <p className={PADDED_PANEL}>{inactive}</p>}
      <ReaderRecord application={application} contact={contact} words={candidatesCopy} />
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
