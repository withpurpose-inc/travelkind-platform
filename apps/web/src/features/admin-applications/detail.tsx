// One application as Admin reads it: everything the Volunteer wrote, with the
// support notes, how to reach them and what has happened beside it. Admin decides
// nothing here.
import type { Form, ReviewedApplication } from "@travelkind/core";
import { nameOf, referenceFor } from "@/features/applications/names";
import { ReaderRecord } from "@/features/applications/reader-record";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { FormReview } from "@/features/forms/form-review";
import { directoryCopy } from "@/features/directory/copy";
import { headingOf } from "@/features/placements/names";
import { organisationAt, reviewAt, routes } from "@/features/site/routes";
import { AsideLayout } from "@/ui/aside-layout";
import { BackLink } from "@/ui/back-link";
import { PageHeader } from "@/ui/workspace/page-header";
import { MoreLink } from "@/ui/workspace/more-link";
import { adminApplicationsCopy } from "./copy";
import type { NoteAction } from "./note-state";
import { SupportNotes } from "./notes";

const words = adminApplicationsCopy;

type Props = Readonly<{
  // The application form as this placement asks it.
  form: Form;
  reviewed: ReviewedApplication;
  // The Host's name, if it has one.
  host?: string;
  action: NoteAction;
  sendingLabel: string;
}>;

function Beside({ reviewed, action, sendingLabel }: Omit<Props, "form" | "host">) {
  const { application, contact, notes } = reviewed;
  return (
    <aside className="grid h-fit gap-4">
      <SupportNotes action={action} notes={notes} sendingLabel={sendingLabel} />
      <ReaderRecord application={application} contact={contact} words={words} />
    </aside>
  );
}

export function AdminApplication(props: Props) {
  const { form, reviewed, host } = props;
  const { application, placement } = reviewed;
  return (
    <AsideLayout wide aside={<Beside {...props} />}>
      <BackLink href={routes.adminApplications}>{words.back}</BackLink>
      <PageHeader
        eyebrow={words.eyebrow}
        title={nameOf(application)}
        intro={`${referenceFor(application)} · ${headingOf(placement)} · ${host ?? directoryCopy.organisations.unnamed}`}
        aside={
          <p>
            <ApplicationStatusBadge status={application.status} words={words.status} />
          </p>
        }
      />
      <p className="text-note">{words.noApproval}</p>
      <div className="mb-4 flex flex-wrap gap-x-6">
        <MoreLink href={reviewAt(placement.id)}>{words.toPlacement}</MoreLink>
        <MoreLink href={organisationAt(placement.organisationId)}>{words.toHost}</MoreLink>
      </div>
      <FormReview form={form} answers={application.answers} titles={words.sections} />
    </AsideLayout>
  );
}
