// A form as people see it once the terms are in it: a field that takes its
// choices from a list offers that list's terms, and a retired term is kept
// marked retired, so that the answers that chose it still read.
import type { Choice, Form, TaxonomyKind } from "../content";
import type { TransactionContext } from "../ports";
import type { Term } from "./model";
import type { TermRepository } from "./repository";

export const choiceOf = ({ key, label, retired }: Term): Choice => ({ key, label, retired });

export function withTerms(
  form: Form,
  termsOf: Readonly<Partial<Record<TaxonomyKind, ReadonlyArray<Term>>>>,
): Form {
  return {
    ...form,
    sections: form.sections.map((section) => ({
      ...section,
      fields: section.fields.map((field) =>
        field.optionsFrom
          ? { ...field, options: (termsOf[field.optionsFrom] ?? []).map(choiceOf) }
          : field,
      ),
    })),
  };
}

// The kinds a form takes its choices from.
const kindsOf = (form: Form): ReadonlyArray<TaxonomyKind> => [
  ...new Set(
    form.sections.flatMap(({ fields }) => fields.flatMap(({ optionsFrom }) => optionsFrom ?? [])),
  ),
];

export async function formWithTerms(
  terms: TermRepository,
  context: TransactionContext,
  form: Form,
): Promise<Form> {
  const kinds = kindsOf(form);
  const lists = await Promise.all(kinds.map((kind) => terms.list(context, kind)));
  return withTerms(form, Object.fromEntries(kinds.map((kind, at) => [kind, lists[at]])));
}
