// How a form is written down (docs/03 §4). A form is defined in code, once, and
// everything else is drawn from the definition.
import type { Choice, FieldType } from "./field-types";
import type { FIELD_SET_KEYS, TaxonomyKind } from "./model";

export type FieldSetKey = (typeof FIELD_SET_KEYS)[number];

// What an answer can be required for.
// "first_placement_submission" is asked of the organisation (R18),
// "placement_submission" of each placement, "application_submission" of each
// application.
export type Stage =
  "signing" | "first_placement_submission" | "placement_submission" | "application_submission";

export type Visibility = "host_private" | "public" | "admin_only";

// The default words, which Admin can replace. Labels show wherever an answer
// does; prompts and guidance only where it is typed.
export type Wording = Readonly<{ label: string; prompt?: string; guidance?: string }>;

// A locked field is one the app itself relies on, so it is always required.
type Requirement =
  | Readonly<{ locked: true; requiredFor: Stage }>
  | Readonly<{ locked?: never; requiredFor?: Stage }>;

export type FieldDefinition = Requirement &
  Readonly<{
    // Names the answer where it is saved. Never renamed or used again.
    key: string;
    type: FieldType;
    // What a choice field offers, in the order shown.
    options?: ReadonlyArray<Choice>;
    // Where the choices are kept instead, in a list Admin edits.
    optionsFrom?: TaxonomyKind;
    // host_private unless said otherwise.
    visibility?: Visibility;
    wording: Wording;
  }>;

export type SectionDefinition = Readonly<{
  key: string;
  wording: Wording;
  fields: ReadonlyArray<FieldDefinition>;
}>;

export type FormDefinition = Readonly<{
  key: FieldSetKey;
  // Raised by every change to the definition.
  version: number;
  sections: ReadonlyArray<SectionDefinition>;
}>;

// A form whose answers no page that anyone can read may show: a field of it
// cannot be written as public, so no change to the form can publish an answer.
type PrivateFieldDefinition = FieldDefinition &
  Readonly<{ visibility?: Exclude<Visibility, "public"> }>;

export type PrivateFormDefinition = Omit<FormDefinition, "sections"> &
  Readonly<{
    sections: ReadonlyArray<
      Omit<SectionDefinition, "fields"> &
        Readonly<{ fields: ReadonlyArray<PrivateFieldDefinition> }>
    >;
  }>;
