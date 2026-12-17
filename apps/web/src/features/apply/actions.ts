// The apply pages' Server Actions (Next.js). Keep their names: a form already open
// names the one it sends to (docs/02, ADR-09).
"use server";

import type { SectionFormState, SubmitState } from "@/features/forms/state";
import { discardDraft, saveDraft, sendApplication, startDraft } from "@/server/application-forms";
import type { SendProblem } from "./problems";

export async function startApplication(slug: string): Promise<void> {
  return startDraft(slug);
}

export async function saveApplication(
  slug: string,
  id: string,
  _: SectionFormState,
  form: FormData,
): Promise<SectionFormState> {
  return saveDraft(slug, id, form);
}

export async function submitApplication(
  slug: string,
  id: string,
  _: SubmitState<SendProblem>,
  form: FormData,
): Promise<SubmitState<SendProblem>> {
  return sendApplication(slug, id, form);
}

export async function discardApplication(slug: string, id: string, form: FormData): Promise<void> {
  return discardDraft(slug, id, form);
}
