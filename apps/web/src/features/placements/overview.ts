// What opens a placement's page: the fields that say what and where it is. They
// are the form's locked ones, which the app relies on, so a form can't drop them.
import {
  LISTING_FIELDS,
  PLACEMENT_IMAGE_SECTION,
  type Form,
  type ShownSection,
} from "@travelkind/core";
import { FIELD_DISPLAYS } from "@/features/forms/inputs";
import type { ReactNode } from "react";

export const OVERVIEW_FIELDS = {
  // The ones the search filters by, so that they are named in one place.
  place: LISTING_FIELDS.location,
  mode: LISTING_FIELDS.mode,
  summary: "short_summary",
} as const;

// What says what and where a placement is, as it is shown: each in words, or
// nothing where it was not answered or is not public.
export function displayOf(sections: ReadonlyArray<ShownSection>, key: string): ReactNode {
  const shown = sections.flatMap(({ fields }) => fields).find(({ field }) => field.key === key);
  return shown && FIELD_DISPLAYS[shown.field.type](shown.answer, shown.field.options);
}

export const openingOf = (
  sections: ReadonlyArray<ShownSection>,
): Readonly<Record<keyof typeof OVERVIEW_FIELDS, ReactNode>> => ({
  place: displayOf(sections, OVERVIEW_FIELDS.place),
  mode: displayOf(sections, OVERVIEW_FIELDS.mode),
  summary: displayOf(sections, OVERVIEW_FIELDS.summary),
});

// With the title, which is the page's heading.
const OPENING: ReadonlyArray<string> = ["title", ...Object.values(OVERVIEW_FIELDS)];

// The sections as they follow the opening, which has already said these.
export const afterOpening = (sections: ReadonlyArray<ShownSection>): ShownSection[] =>
  sections
    .map((section) => ({
      ...section,
      fields: section.fields.filter(({ field }) => !OPENING.includes(field.key)),
    }))
    .filter(({ fields }) => fields.length > 0);

// The cards of a placement's page in the form's order, with the images' own where
// there are images and no answer in their section to hold them.
export function withImageSection(
  form: Form,
  sections: ReadonlyArray<ShownSection>,
  hasImages: boolean,
): ReadonlyArray<ShownSection> {
  if (!hasImages || sections.some(({ key }) => key === PLACEMENT_IMAGE_SECTION)) return sections;
  const own = form.sections.find(({ key }) => key === PLACEMENT_IMAGE_SECTION);
  if (!own) return sections;
  const order = form.sections.map(({ key }) => key);
  return [...sections, { key: own.key, wording: own.wording, fields: [] }].sort(
    (a, b) => order.indexOf(a.key) - order.indexOf(b.key),
  );
}
