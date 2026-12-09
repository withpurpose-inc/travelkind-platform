// A submitted placement as Admin reviews it: all of it, as a volunteer would be
// shown it, with the decision beside it while there is one to make, and what was
// decided before below.
import { isLive, statusAfter, type PlacementRecord, type Form } from "@travelkind/core";
import { activityOf } from "@/features/placements/activity";
import { PlacementView } from "@/features/placements/placement-view";
import { PlacementStatusBadge } from "@/features/placements/status-badge";
import { routes } from "@/features/site/routes";
import { BackLink } from "@/ui/back-link";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { VersionAction, type VersionedAction } from "@/features/forms/version-action";
import { PADDED_PANEL } from "@/ui/surface";
import { Timeline } from "@/ui/timeline";
import { Card } from "@/ui/workspace/card";
import { reviewCopy } from "./copy";
import { DecisionForm } from "./decision-form";
import type { ReviewAction } from "./decision-state";
import { ReviewOutcome } from "./outcome";

const { review } = reviewCopy;

type Props = Readonly<{
  form: Form;
  record: PlacementRecord;
  host: string;
  action: ReviewAction;
  sendingLabel: string;
  // Takes it down: a live placement can be, whatever its Host is changing.
  takeDown: VersionedAction;
}>;

export function PlacementReview({ form, record, host, action, sendingLabel, takeDown }: Props) {
  const { placement, submissions } = record;
  // What was sent in: it is what is decided on, whatever the Host does after.
  const [latest] = submissions;
  const deciding = statusAfter(placement.status, "save_review_note") !== undefined;
  const takeable = statusAfter(placement.status, "archive", isLive(placement)) !== undefined;
  return (
    <PlacementView
      wide
      everything
      form={form}
      answers={latest?.answers ?? placement.answers}
      number={placement.number}
      host={host}
      pictures={record.pictures}
      eyebrow={review.eyebrow}
      top={<BackLink href={routes.adminPlacements}>{review.back}</BackLink>}
      notice={
        <>
          <p className="mb-6 flex flex-wrap items-center gap-3 rounded-control bg-sunken px-4 py-3 text-note">
            <PlacementStatusBadge status={placement.status} />
            <span>{review.intro}</span>
          </p>
          <ReviewOutcome submissions={submissions} />
        </>
      }
      actions={
        <>
          <div className={PADDED_PANEL}>
            {deciding ? (
              <DecisionForm
                action={action}
                recordVersion={placement.version}
                saved={{ message: latest?.messageToHost, note: latest?.internalNote }}
                sendingLabel={sendingLabel}
              />
            ) : (
              <p className="text-note">{review.closed}</p>
            )}
          </div>
          {takeable && (
            <div className={PADDED_PANEL}>
              <p className="mb-3 text-note">{review.takeDownHint}</p>
              <VersionAction
                action={takeDown}
                recordVersion={placement.version}
                className={SECONDARY_STYLE}
                pendingLabel={review.takingDown}
              >
                {review.takeDown}
              </VersionAction>
            </div>
          )}
          <Card title={review.history} level={2}>
            <Timeline entries={activityOf(record)} />
          </Card>
        </>
      }
    />
  );
}
