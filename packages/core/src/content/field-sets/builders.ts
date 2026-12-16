// The helpers the form definitions are written with. Each form says once who
// reads its answers and what it is required for, and then only its questions.
import type { FieldDefinition, Stage, Visibility } from "../definition";
import type { Choice, FieldType } from "../field-types";
import type { TaxonomyKind } from "../model";

type Extra = Readonly<{ options?: ReadonlyArray<Choice>; optionsFrom?: TaxonomyKind }>;

export const section = <Field extends FieldDefinition>(
  key: string,
  label: string,
  guidance: string,
  fields: ReadonlyArray<Field>,
) => ({ key, wording: { label, guidance }, fields });

// Every field of a form is read by those the visibility names. `needed` is
// required before the stage can be passed, and `locked` also relied on by the
// app, so that it is always required.
export function fieldsFor<Reader extends Visibility>(visibility: Reader, stage: Stage) {
  const optional = (key: string, type: FieldType, label: string, extra: Extra = {}) =>
    ({ key, type, visibility, wording: { label }, ...extra }) as const;

  const needed = (
    ...given: Parameters<typeof optional>
  ): FieldDefinition & Readonly<{ visibility: Reader }> => ({
    ...optional(...given),
    requiredFor: stage,
  });

  const locked = (
    ...given: Parameters<typeof optional>
  ): FieldDefinition & Readonly<{ visibility: Reader }> => ({
    ...optional(...given),
    requiredFor: stage,
    locked: true,
  });

  return { optional, needed, locked };
}
