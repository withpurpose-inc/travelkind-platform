// A Host's placement as the review sees it: where it stands, what comes next,
// what TravelKind said, and what has happened so far.
import { isLive, statusAfter, type PlacementRecord } from "@travelkind/core";
import { placementPreviewAt, publicPlacementAt, routes } from "@/features/site/routes";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { AsideLayout } from "@/ui/aside-layout";
import { BackLink } from "@/ui/back-link";
import { PageLink } from "@/ui/page-link";
import { VersionAction, type VersionedAction } from "@/features/forms/version-action";
import { Steps } from "@/ui/steps";
import { Timeline } from "@/ui/timeline";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { activityOf } from "./activity";
import { placementsCopy } from "./copy";
import { mainActionOf } from "./main-action";
import { headingOf } from "./names";
import { stagesOf } from "./stages";
import { PlacementStatusBadge } from "./status-badge";

const { progress: words, editor, actions } = placementsCopy;

type Props = Readonly<{
  record: PlacementRecord;
  // Takes a published placement up again, to change it.
  revise: VersionedAction;
}>;

export function PlacementProgress({ record, revise }: Props) {
  const { placement, submissions } = record;
  const main = mainActionOf(placement.id, placement.status);
  const editable = statusAfter(placement.status, "save") !== undefined;
  const revisable = statusAfter(placement.status, "start_revision") !== undefined;
  const stages = stagesOf(placement.status);
  const said = submissions[0]?.messageToHost;
  return (
    <AsideLayout>
      <BackLink href={routes.hostPlacements}>{placementsCopy.title}</BackLink>
      <PageHeader eyebrow={words.eyebrow} title={words.title} intro={words.intro} />
      <Card title={headingOf(placement)}>
        <p className="mb-4">
          <PlacementStatusBadge status={placement.status} />
        </p>
        {stages && (
          <div className="mb-5" role="group" aria-label={words.stages}>
            <Steps steps={stages} done={words.done} across />
          </div>
        )}
        <h3 className="mb-1 text-caption font-semibold">{words.next}</h3>
        <p className="max-w-152.5 text-small">{words.nextStep[placement.status]}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <PageLink href={main.href} prefetch={false} className={ACTION_STYLE}>
            <span>{main.label}</span>
            <span aria-hidden="true">→</span>
          </PageLink>
          {isLive(placement) && placement.slug && (
            <PageLink
              href={publicPlacementAt(placement.slug)}
              prefetch={false}
              className={SECONDARY_STYLE}
            >
              {words.publicPage}
            </PageLink>
          )}
          {revisable && (
            <VersionAction
              action={revise}
              recordVersion={placement.version}
              className={SECONDARY_STYLE}
              pendingLabel={actions.revising}
            >
              {actions.startRevision}
            </VersionAction>
          )}
          {editable && (
            <PageLink
              href={placementPreviewAt(placement.id)}
              prefetch={false}
              className={SECONDARY_STYLE}
            >
              {editor.preview}
            </PageLink>
          )}
        </div>
      </Card>
      {said && (
        <div
          role="note"
          className="mb-4 rounded-panel border-l-4 border-l-action bg-raised p-6 shadow-card"
        >
          <h2 className="mb-2 text-small font-semibold">{words.message}</h2>
          <p className="max-w-152.5 text-small whitespace-pre-line">{said}</p>
        </div>
      )}
      <Card title={words.activity}>
        <Timeline entries={activityOf(record)} />
      </Card>
    </AsideLayout>
  );
}
