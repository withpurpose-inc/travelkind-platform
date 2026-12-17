// A placement as a volunteer reads it: what and where it is first, then each
// filled section in order, with the fee panel and whatever the page offers beside
// them. The same for the Host's preview, the public page and Admin's review.
import type { ReactNode } from "react";
import {
  answeredSections,
  publicSections,
  type Answers,
  type Form,
  type Pictures,
  PLACEMENT_IMAGE_SECTION,
} from "@travelkind/core";
import { FIELD_DISPLAYS } from "@/features/forms/inputs";
import { AsideLayout } from "@/ui/aside-layout";
import { DetailsList } from "@/ui/details-list";
import { Eyebrow } from "@/ui/eyebrow";
import { Card } from "@/ui/workspace/card";
import { placementsCopy } from "./copy";
import { FeePanel } from "./fee-panel";
import { PlaceChips, ReferenceLine } from "./identity";
import { titleOf } from "./names";
import { afterOpening, openingOf, withImageSection } from "./overview";
import { hasPictures, PlacementPictures } from "./placement-pictures";

type Props = Readonly<{
  form: Form;
  answers: Answers;
  // Which placement, as the reference counts it.
  number: number;
  // The organisation's name.
  host: string;
  // What every placement says about applying and fees: a volunteer's panel, left
  // out where the placement is being reviewed.
  feeNote?: string;
  // The panel's ways to apply to it and to save it (FeePanel).
  apply?: ReactNode;
  save?: ReactNode;
  // Everything answered, as one who reviews sees it, not only what a visitor may.
  everything?: boolean;
  // The images shown in the section of the images, where there are any.
  pictures?: Pictures;
  // Above the title.
  eyebrow?: string;
  // Room beside it for a form, not only for a panel.
  wide?: boolean;
  // Above the placement: a way back.
  top?: ReactNode;
  // Between what opens it and its sections: what the page has to say of it.
  notice?: ReactNode;
  // Below the fee panel: what can be done from this page.
  actions?: ReactNode;
}>;

export function PlacementView({
  form,
  answers,
  number,
  host,
  feeNote,
  apply,
  save,
  everything = false,
  pictures,
  eyebrow = placementsCopy.preview.eyebrow,
  wide,
  top,
  notice,
  actions,
}: Props) {
  const sections = (everything ? answeredSections : publicSections)(form, answers);
  const pictured = pictures !== undefined && hasPictures(pictures);
  const opening = openingOf(sections);
  return (
    <AsideLayout
      wide={wide}
      aside={
        <aside>
          <div className="grid gap-4 roomy:sticky roomy:top-10">
            {feeNote !== undefined && <FeePanel note={feeNote} apply={apply} save={save} />}
            {actions}
          </div>
        </aside>
      }
    >
      {top}
      <header className="rise-in mb-8">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="max-w-152.5 text-heading font-medium leading-heading tracking-heading wide:text-title">
          {titleOf(answers)}
        </h1>
        <ReferenceLine number={number} host={host} className="mt-2" />
        <PlaceChips place={opening.place} mode={opening.mode} className="mt-4" />
        {opening.summary && <p className="mt-5 max-w-152.5 text-small">{opening.summary}</p>}
      </header>
      {notice}
      {withImageSection(form, afterOpening(sections), pictured).map(({ key, wording, fields }) => (
        <Card key={key} title={wording.label}>
          {fields.length > 0 && (
            <DetailsList
              stacked
              details={fields.map(({ field, answer }) => ({
                term: field.wording.label,
                value: FIELD_DISPLAYS[field.type](answer, field.options),
              }))}
            />
          )}
          {pictures && key === PLACEMENT_IMAGE_SECTION && (
            <div className={fields.length > 0 ? "mt-6" : ""}>
              <PlacementPictures pictures={pictures} />
            </div>
          )}
        </Card>
      ))}
    </AsideLayout>
  );
}
