// What a visitor asked the listing for, made safe to run (docs/03 §2). The web
// layer hands over the raw query values and takes what comes back: it judges
// none of them itself.
import { fieldsOf, type Choice, type Form } from "../content";
import { pageNumberOf } from "../ports";
import { LISTING_FIELDS } from "./listing";

// The longest a keyword or a place may be. A longer one is cut, not refused:
// the page then shows what was searched for.
export const CRITERIA_TEXT_MAX = 100;

export type PlacementCriteria = Readonly<{
  q?: string;
  mode?: string;
  location?: string;
  expertise?: string;
  // From 1.
  page: number;
}>;

// The values as they came in the address, each the first given.
export type RawCriteria = Readonly<
  Partial<Record<"q" | "mode" | "location" | "expertise" | "page", string>>
>;

// What the filters may be set to now.
export type Offered = Readonly<{
  modes: ReadonlyArray<Choice>;
  expertise: ReadonlyArray<Choice>;
}>;

const offeredBy = (form: Form, key: string): ReadonlyArray<Choice> =>
  (fieldsOf(form).find((field) => field.key === key)?.options ?? []).filter(
    ({ retired }) => !retired,
  );

export const offeredIn = (form: Form): Offered => ({
  modes: offeredBy(form, LISTING_FIELDS.mode),
  expertise: offeredBy(form, LISTING_FIELDS.expertise),
});

// Words on one line: no control characters, spaces closed up, cut short.
function wordsOf(typed: string | undefined): string | undefined {
  const words = (typed ?? "")
    // eslint-disable-next-line no-control-regex -- control characters are what is removed
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CRITERIA_TEXT_MAX)
    .trim();
  return words === "" ? undefined : words;
}

const oneOf = (choices: ReadonlyArray<Choice>, key: string | undefined) =>
  choices.find((choice) => choice.key === key)?.key;

// A value that is not one of what is offered is as if it was not given.
export function criteriaOf(raw: RawCriteria, offered: Offered): PlacementCriteria {
  return {
    q: wordsOf(raw.q),
    mode: oneOf(offered.modes, raw.mode),
    location: wordsOf(raw.location),
    expertise: oneOf(offered.expertise, raw.expertise),
    page: pageNumberOf(raw.page),
  };
}

// Whether anything narrows the search.
export const isNarrowed = ({ q, mode, location, expertise }: PlacementCriteria) =>
  [q, mode, location, expertise].some((value) => value !== undefined);
