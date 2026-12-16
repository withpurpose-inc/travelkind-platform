// Content that Admin can edit (docs/03 §4). The form schema stays in code.

export const FIELD_SET_KEYS = ["organisation_details", "placement", "application"] as const;

// A piece of wording Admin can edit, such as an email's subject.
export type ContentBlock = Readonly<{
  id: string;
  // Moves on each change, so that a change based on an older one is refused.
  version: number;
  key: string;
  body: string;
}>;

// The records whose every change is kept, as it then stood.
export const CONTENT_HISTORY_SUBJECTS = [
  "content_block",
  "content_override",
  "taxonomy_term",
] as const;

// The lists of terms Admin keeps, which a form's choices and the listing's
// filters are drawn from (docs/03 §4).
export const TAXONOMY_KINDS = ["expertise"] as const;

export type TaxonomyKind = (typeof TAXONOMY_KINDS)[number];

export const isTaxonomyKind = (value: string): value is TaxonomyKind =>
  (TAXONOMY_KINDS as ReadonlyArray<string>).includes(value);

// What an override of the default wording applies to.
export const OVERRIDE_TARGETS = ["section", "field"] as const;
