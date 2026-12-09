// The Host's check of a placement before it goes to TravelKind: the page a
// volunteer would read, what is still missing, and the way to edit or submit.
import { findingsFor, statusAfter, type PlacementRecord, type Form } from "@travelkind/core";
import { placementAt, placementEditAt, routes } from "@/features/site/routes";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { BackLink } from "@/ui/back-link";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { placementsCopy } from "./copy";
import { MissingAnswers } from "./missing-answers";
import { PlacementView } from "./placement-view";
import { SubmitPlacement } from "./submit-form";
import type { SubmitAction } from "./submit-state";

const { preview } = placementsCopy;

type Props = Readonly<{
  form: Form;
  record: PlacementRecord;
  host: string;
  feeNote: string;
  submit: SubmitAction;
  sendingLabel: string;
}>;

export function PlacementPreview({ form, record, host, feeNote, submit, sendingLabel }: Props) {
  const { placement } = record;
  const findings = findingsFor(form, placement.answers, "placement_submission");
  const editable = statusAfter(placement.status, "save") !== undefined;
  const submittable = statusAfter(placement.status, "submit") !== undefined;
  return (
    <PlacementView
      form={form}
      answers={placement.answers}
      number={placement.number}
      host={host}
      feeNote={feeNote}
      pictures={record.pictures}
      top={<BackLink href={routes.host}>{preview.back}</BackLink>}
      notice={
        <>
          <p className="mb-6 rounded-control bg-sunken px-4 py-3 text-note">{preview.intro}</p>
          {submittable && (
            <MissingAnswers form={form} findings={findings} placementId={placement.id} />
          )}
        </>
      }
      actions={
        <div className={`grid gap-3 ${PADDED_PANEL}`}>
          {editable && (
            <PageLink
              href={placementEditAt(placement.id)}
              prefetch={false}
              className={SECONDARY_STYLE}
            >
              {preview.edit}
            </PageLink>
          )}
          {submittable && (
            <SubmitPlacement
              action={submit}
              recordVersion={placement.version}
              incomplete={findings.length > 0}
              sendingLabel={sendingLabel}
            />
          )}
          {!editable && (
            <PageLink href={placementAt(placement.id)} prefetch={false} className={SECONDARY_STYLE}>
              {placementsCopy.actions.status}
            </PageLink>
          )}
        </div>
      }
    />
  );
}
