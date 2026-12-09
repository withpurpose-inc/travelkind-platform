// What opens a placement's page: the fields that say what and where it is. They
// are the form's locked ones, which the app relies on, so a form can't drop them.
import type { ShownSection } from "@travelkind/core";

export const OVERVIEW_FIELDS = {
  place: "location",
  mode: "delivery_mode",
  summary: "short_summary",
} as const;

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
