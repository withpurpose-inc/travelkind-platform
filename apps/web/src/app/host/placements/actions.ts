// The placement forms' Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import type { SectionFormState } from "@/features/forms/state";
import { startPlacement, submitPlacementSection } from "@/server/placement-forms";

export async function createPlacement(): Promise<void> {
  await startPlacement();
}

export async function savePlacementSection(
  id: string,
  _: SectionFormState,
  form: FormData,
): Promise<SectionFormState> {
  return submitPlacementSection(id, form);
}
