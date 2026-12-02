// Keeps a copy of each version of the forms: part of a release (docs/03 §4).
import type { TransactionContext } from "../ports";
import type { Form } from "./form";
import { publicationOf } from "./publication";
import type { FormRepository } from "./repository";

// Why nothing was published, one reason to a line.
export class FormPublicationError extends Error {
  readonly reasons: ReadonlyArray<string>;

  constructor(reasons: ReadonlyArray<string>) {
    super(["The forms can't be published:", ...reasons.map((reason) => `- ${reason}`)].join("\n"));
    this.name = "FormPublicationError";
    this.reasons = reasons;
  }
}

// Publishes each form that is new, and answers with those it did. All or none: a
// refusal is thrown, which undoes the transaction.
export async function publishForms(
  repository: FormRepository,
  context: TransactionContext,
  forms: ReadonlyArray<Form>,
): Promise<ReadonlyArray<Form>> {
  // One release at a time, so that each sees what the one before published.
  await repository.lockPublishing(context);
  const added: Form[] = [];
  const reasons: string[] = [];
  for (const form of forms) {
    const publication = publicationOf(form, await repository.published(context, form.key));
    if (publication.outcome === "refused") reasons.push(...publication.reasons);
    if (publication.outcome === "publish") {
      await repository.add(context, form);
      added.push(form);
    }
  }
  if (reasons.length > 0) throw new FormPublicationError(reasons);
  return added;
}
