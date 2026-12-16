// What a visitor can search a published placement by (docs/03 §2). Made from the
// public answers alone, when the placement is published: whatever a field is
// not public in, no search can find it by.
import { publicSections, type Answers, type Form } from "../content";

// The fields of the placement form that the listing's filters read.
export const LISTING_FIELDS = {
  mode: "delivery_mode",
  location: "location",
  expertise: "expertise",
} as const;

export type PlacementListing = Readonly<{
  // Every public answer typed in words, to search by keyword.
  text: string;
  // The key of the delivery mode chosen.
  mode?: string;
  // The words of the location, as the Host wrote them.
  location?: string;
  // The keys of the expertise areas chosen.
  expertise: ReadonlyArray<string>;
}>;

const TEXT_TYPES: ReadonlyArray<string> = ["short_text", "long_text"];

export function listingOf(form: Form, answers: Answers): PlacementListing {
  const shown = publicSections(form, answers).flatMap(({ fields }) => fields);
  const answerTo = (key: string) => shown.find(({ field }) => field.key === key)?.answer;
  const mode = answerTo(LISTING_FIELDS.mode);
  const location = answerTo(LISTING_FIELDS.location);
  const expertise = answerTo(LISTING_FIELDS.expertise);
  return {
    text: shown
      .flatMap(({ field, answer }) =>
        TEXT_TYPES.includes(field.type) && typeof answer === "string" ? [answer] : [],
      )
      .join("\n"),
    mode: typeof mode === "string" ? mode : undefined,
    location: typeof location === "string" ? location : undefined,
    expertise: Array.isArray(expertise) ? expertise : [],
  };
}
