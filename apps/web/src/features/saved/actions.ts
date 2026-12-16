// The saved placements forms' Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import { submitRemoveSaved, submitSave } from "@/server/saved-forms";

export async function savePlacement(form: FormData): Promise<void> {
  return submitSave(form);
}

export async function removeSavedPlacement(form: FormData): Promise<void> {
  return submitRemoveSaved(form);
}
