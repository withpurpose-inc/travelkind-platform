// A placement being developed: what TravelKind asked, then the form section by
// section with a way to each. Once it can't be changed, what it holds.
import {
  PLACEMENT_IMAGE_SECTION,
  sectionState,
  statusAfter,
  type Form,
  type PlacementRecord,
} from "@travelkind/core";
import type { ReactNode } from "react";
import { FormReview } from "@/features/forms/form-review";
import { FormSections } from "@/features/forms/form-sections";
import { SectionRail } from "@/features/forms/section-rail";
import type { SectionAction } from "@/features/forms/state";
import { placementPreviewAt, routes } from "@/features/site/routes";
import { AsideLayout } from "@/ui/aside-layout";
import { BackLink } from "@/ui/back-link";
import { formatMoment } from "@/ui/day";
import { ACTION_STYLE } from "@/ui/action-style";
import { PageLink } from "@/ui/page-link";
import { StickyActionBar } from "@/ui/sticky-action-bar";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { placementsCopy } from "./copy";
import { headingOf } from "./names";
import { PlacementStatusBadge } from "./status-badge";

const STAGE = "placement_submission";
const { editor } = placementsCopy;

type Props = Readonly<{
  form: Form;
  record: PlacementRecord;
  action: SectionAction;
  sendingLabel: string;
  // The images, drawn under the questions of the section that holds them.
  images: ReactNode;
}>;

export function PlacementEditor({ form, record, action, sendingLabel, images }: Props) {
  const { placement, submissions } = record;
  const editable = statusAfter(placement.status, "save") !== undefined;
  const asked =
    placement.status === "changes_requested" ? submissions[0]?.messageToHost : undefined;
  const rail = form.sections.map((section) => ({
    key: section.key,
    label: section.wording.label,
    complete: sectionState(section, placement.answers, STAGE) === "complete",
  }));
  return (
    <AsideLayout
      aside={
        editable && (
          <aside className="max-roomy:hidden">
            <div className="sticky top-10">
              <SectionRail label={editor.sections} done={editor.done} sections={rail} />
            </div>
          </aside>
        )
      }
    >
      <BackLink href={routes.host}>{editor.back}</BackLink>
      <PageHeader
        eyebrow={editor.eyebrow}
        title={editor.title}
        intro={editor.intro}
        aside={
          <p>
            <PlacementStatusBadge status={placement.status} />
          </p>
        }
      />
      <p className="mb-6 text-note">
        <span className="font-semibold">{headingOf(placement)}</span>
        <span className="block text-caption">
          {editor.lastSaved} · {formatMoment(placement.updatedAt)}
        </span>
      </p>
      {asked && (
        <div role="note" className="mb-6">
          <Card title={editor.requested}>
            <p className="text-small whitespace-pre-line">{asked}</p>
          </Card>
        </div>
      )}
      {editable ? (
        <div className="group/editor">
          <FormSections
            form={form}
            answers={placement.answers}
            stage={STAGE}
            recordVersion={placement.version}
            action={action}
            sendingLabel={sendingLabel}
            beside={{ [PLACEMENT_IMAGE_SECTION]: images }}
          />
          <StickyActionBar>
            <PageLink
              href={placementPreviewAt(placement.id)}
              prefetch={false}
              className={`${ACTION_STYLE} shrink-0`}
            >
              <span>{editor.preview}</span>
              <span aria-hidden="true">→</span>
            </PageLink>
            <p className="min-w-0 flex-1 basis-56 text-caption">
              {editor.previewHint}
              {/* Shown while any section holds typing that is not saved. */}
              <span className="hidden font-semibold group-has-[[data-unsaved]]/editor:inline">
                {" "}
                {editor.previewUnsaved}
              </span>
            </p>
          </StickyActionBar>
        </div>
      ) : (
        <>
          <p className="mb-6 text-small font-semibold">{editor.readOnly}</p>
          <FormReview form={form} answers={placement.answers} />
        </>
      )}
    </AsideLayout>
  );
}
