// A form as the rest of the app is given it, with what it requires. Another
// source of requirements would join here (docs/03 §4).
import type {
  FieldDefinition,
  FormDefinition,
  SectionDefinition,
  Stage,
  Visibility,
} from "./definition";
import { FORM_DEFINITIONS } from "./field-sets";

export type Field = Omit<FieldDefinition, "visibility" | "locked" | "requiredFor"> &
  Readonly<{ visibility: Visibility; locked: boolean; requiredFor?: Stage }>;

export type Section = Omit<SectionDefinition, "fields"> &
  Readonly<{ fields: ReadonlyArray<Field> }>;

export type Form = Omit<FormDefinition, "sections"> &
  Readonly<{ sections: ReadonlyArray<Section> }>;

const toField = ({ visibility, locked, ...field }: FieldDefinition): Field => ({
  ...field,
  visibility: visibility ?? "host_private",
  locked: locked === true,
});

export const toForm = ({ sections, ...form }: FormDefinition): Form => ({
  ...form,
  sections: sections.map(({ fields, ...section }) => ({ ...section, fields: fields.map(toField) })),
});

export type FormKey = keyof typeof FORM_DEFINITIONS;

export const currentForm = (key: FormKey): Form => toForm(FORM_DEFINITIONS[key]);

export const currentForms = (): ReadonlyArray<Form> => Object.values(FORM_DEFINITIONS).map(toForm);

export const fieldsOf = (form: Form) => form.sections.flatMap((section) => section.fields);

// The form without the sections that ask nothing yet (R18's first-placement
// section waits for TravelKind's questions), which a person need not be shown.
export const askedForm = (form: Form): Form => ({
  ...form,
  sections: form.sections.filter(({ fields }) => fields.length > 0),
});
