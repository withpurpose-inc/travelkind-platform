// A Host's dashboard, as the wireframe lays it out, of what the app holds so far.
// Applications join it when they are built.
import {
  currentForm,
  entryOf,
  findingsFor,
  progressFor,
  type Agreement,
  type Organisation,
} from "@travelkind/core";
import { formsCopy } from "@/features/forms/copy";
import { textOf } from "@/features/organisation/answer-text";
import { AgreementDetails } from "@/features/organisation/agreement-details";
import { recordCopy } from "@/features/organisation/copy";
import { OrganisationStatusBadge } from "@/features/organisation/status-badge";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { ActionLink } from "@/ui/action-link";
import { DetailsList } from "@/ui/details-list";
import { LabelledStatus } from "@/ui/labelled-status";
import { PageLink } from "@/ui/page-link";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { PADDED_PANEL } from "@/ui/surface";
import { Card } from "@/ui/workspace/card";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";
import { Progress } from "@/ui/workspace/progress";
import { RecordSection } from "@/ui/workspace/record-section";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { hostCopy, organisationCopy } from "./copy";
import { HostJourney } from "./journey";
import { hostLinks } from "./links";

type Props = Readonly<{
  organisation?: Organisation;
  signature?: Agreement;
}>;

// The organisation's name and country, and how far its details have come.
function Profile({ organisation }: Readonly<{ organisation?: Organisation }>) {
  const { profile, actions } = hostCopy;
  if (!organisation) return <EmptyState>{profile.none}</EmptyState>;
  const { details } = organisation;
  const { done, total } = progressFor(currentForm("organisation_details"), details, "signing");
  const shown = (key: string) => textOf(entryOf(details, key)) ?? "—";
  return (
    <div className={PADDED_PANEL}>
      <Progress label={formsCopy.progress(done, total)} done={done} total={total} />
      <DetailsList
        details={[
          { term: profile.name, value: shown("organisation_name") },
          { term: profile.country, value: shown("country_or_region") },
        ]}
      />
      <PageLink
        href={routes.hostOrganisation}
        className="tap-target mt-4 text-note text-link underline"
      >
        {organisation.status === "draft" ? actions.draft.link : organisationCopy.review.edit}
      </PageLink>
    </div>
  );
}

function Header({ organisation }: Readonly<{ organisation?: Organisation }>) {
  const { eyebrow, heading, unnamed, toDo, ready, statusLabel, notStarted } = hostCopy;
  const name = textOf(organisation?.details.organisation_name) ?? unnamed;
  return (
    <PageHeader
      eyebrow={eyebrow}
      title={heading}
      intro={`${name} · ${organisation?.status === "active" ? ready : toDo}`}
      aside={
        <p>
          <LabelledStatus label={statusLabel}>
            {organisation ? (
              <OrganisationStatusBadge status={organisation.status} />
            ) : (
              <StatusBadge tone="neutral">{notStarted}</StatusBadge>
            )}
          </LabelledStatus>
        </p>
      }
    />
  );
}

export function HostOverview({ organisation, signature }: Props) {
  const status = organisation?.status ?? "none";
  const action = hostCopy.actions[status];
  const href =
    status === "none" || status === "draft" ? routes.hostOrganisation : routes.hostReview;
  // An active Host is asked for what the form has come to require.
  const missing =
    organisation?.status === "active" &&
    findingsFor(currentForm("organisation_details"), organisation.details, "signing").length > 0;
  const { newlyRequired, placements, journey, profile } = hostCopy;
  return (
    <Workspace
      nav={<WorkspaceNav label={AREAS.host_member.eyebrow} links={hostLinks(!!organisation)} />}
    >
      <Header organisation={organisation} />
      <ActionPanel
        eyebrow={hostCopy.nextAction}
        title={action.title}
        body={action.body}
        action={{ href, label: action.link }}
      />
      {missing && (
        <div role="note" className="mt-5">
          <Card title={newlyRequired.title}>
            <p className="mb-5 text-small">{newlyRequired.body}</p>
            <ActionLink href={routes.hostOrganisation}>{newlyRequired.link}</ActionLink>
          </Card>
        </div>
      )}
      <RecordSection title={profile.title}>
        <Profile organisation={organisation} />
      </RecordSection>
      {signature && (
        <RecordSection title={recordCopy.agreement.title}>
          <div className={PADDED_PANEL}>
            <AgreementDetails agreement={signature} />
          </div>
        </RecordSection>
      )}
      <RecordSection title={placements.title}>
        <EmptyState>
          <p className="mb-2">{placements.about}</p>
          <p>
            <span className="font-semibold">{placements.create}</span>{" "}
            {status === "active" ? placements.active : placements.locked}
          </p>
        </EmptyState>
      </RecordSection>
      <RecordSection title={journey.title} note={journey.note}>
        <HostJourney active={status === "active"} />
      </RecordSection>
    </Workspace>
  );
}
