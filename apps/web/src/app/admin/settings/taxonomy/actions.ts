// The lists page's Server Actions (Next.js). Keep their names: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { TermState } from "@/features/taxonomy/states";
import { submitTermAdded, submitTermRenamed, submitTermStanding } from "@/server/taxonomy-forms";

export async function addTerm(_: TermState, form: FormData): Promise<TermState> {
  return submitTermAdded(form);
}

export async function renameTerm(_: TermState, form: FormData): Promise<TermState> {
  return submitTermRenamed(form);
}

export async function changeTermStanding(_: TermState, form: FormData): Promise<TermState> {
  return submitTermStanding(form);
}
