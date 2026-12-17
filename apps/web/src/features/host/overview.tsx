// A Host's dashboard, as the wireframe lays it out.
import {
  currentForm,
  entryOf,
  findingsFor,
  progressFor,
  type Agreement,
  type CandidateGroup,
  type Organisation,
  type Placement,
  type PlacementCounts,
} from "@travelkind/core";
import {
  CandidatesByPlacement,
  WaitingCandidates,
} from "@/features/candidates/dashboard-candidates";
import { candidatesCopy } from "@/features/candidates/copy";
import { waitingOf } from "@/features/candidates/totals";
import { formsCopy } from "@/features/forms/copy";
import { textOf } from "@/features/organisation/answer-text";
import { AgreementDetails } from "@/features/organisation/agreement-details";
import { recordCopy } from "@/features/organisation/copy";
import { placementsCopy } from "@/features/placements/copy";
import { CreatePlacement, type CreateAction } from "@/features/placements/create-button";
import { totalsOf } from "@/features/placements/totals";
import { OrganisationStatusBadge } from "@/features/organisation/status-badge";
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
import { Stats } from "@/ui/workspace/stats";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { hostCopy, organisationCopy } from "./copy";
import { HostJourney } from "./journey";
import { HostFrame } from "./host-frame";
import { PlacementsSection } from "./placements-section";

type Props = Readonly<{
  organisation?: Organisation;
  signature?: Agreement;
  // The placements, once the organisation can have any.
  developing?: Readonly<{
    counts: PlacementCounts;
    latest: ReadonlyArray<Placement>;
    create: CreateAction;
  }>;
  // The placements that have applications.
  candidates?: ReadonlyArray<CandidateGroup>;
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

// The one thing to do next: the organisation's own steps, then placements.
function NextAction({ organisation, developing }: Pick<Props, "organisation" | "developing">) {
  const eyebrow = hostCopy.nextAction;
  if (developing) {
    const control = <CreatePlacement action={developing.create} />;
    return <ActionPanel eyebrow={eyebrow} {...placementsCopy.nextAction} control={control} />;
  }
  const saved = organisation?.status === "draft" ? "draft" : "ready_to_sign";
  const status = organisation ? saved : "none";
  const { title, body, link } = hostCopy.actions[status];
  const href = status === "ready_to_sign" ? routes.hostReview : routes.hostOrganisation;
  return <ActionPanel eyebrow={eyebrow} title={title} body={body} action={{ href, label: link }} />;
}

export function HostOverview({ organisation, signature, developing, candidates = [] }: Props) {
  // An active Host is asked for what the form has come to require.
  const missing =
    organisation?.status === "active" &&
    findingsFor(currentForm("organisation_details"), organisation.details, "signing").length > 0;
  const { newlyRequired, journey, profile } = hostCopy;
  const totals = developing && totalsOf(developing.counts);
  const waiting = waitingOf(candidates).count;
  const { stats } = placementsCopy;
  return (
    <HostFrame saved={!!organisation} placements={totals?.total} awaiting={developing && waiting}>
      <Header organisation={organisation} />
      <WaitingCandidates groups={candidates} />
      <NextAction organisation={organisation} developing={developing} />
      {totals && totals.total > 0 && (
        <Stats
          label={stats.label}
          stats={[
            { label: stats.total, value: totals.total, href: routes.hostPlacements },
            { label: stats.awaiting, value: totals.awaiting, href: routes.hostPlacements },
            { label: stats.published, value: totals.published, href: routes.hostPlacements },
            { label: candidatesCopy.stat, value: waiting, href: routes.hostApplications },
          ]}
        />
      )}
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
      <PlacementsSection latest={developing?.latest} />
      <CandidatesByPlacement groups={candidates} />
      <RecordSection title={journey.title} note={journey.note}>
        <HostJourney active={organisation?.status === "active"} />
      </RecordSection>
    </HostFrame>
  );
}
