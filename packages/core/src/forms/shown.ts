// A form as people are shown it: the one in code, with the wording Admin has
// changed and the terms Admin keeps in it. Nobody's secret: the words and the
// choices are on every page that asks the questions.
import { currentForm, type Form, type FormKey } from "../content";
import type { Transaction } from "../ports";
import { formWithTerms, type TermRepository } from "../taxonomy";
import { withWording, type WordingRepository } from "../wording";

type Dependencies = Readonly<{
  transaction: Transaction;
  wording: WordingRepository;
  terms: TermRepository;
}>;

export function shownForms({ transaction, wording, terms }: Dependencies) {
  return {
    form: (formKey: FormKey): Promise<Form> =>
      transaction.run(async (context) =>
        withWording(
          await formWithTerms(terms, context, currentForm(formKey)),
          await wording.list(context, formKey),
        ),
      ),
  };
}

export type ShownForms = ReturnType<typeof shownForms>;
