// The Host conditions page's Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import type { ConditionsState } from "@/features/conditions/states";
import { submitChoice, submitVersion } from "@/server/conditions-forms";

export async function addConditionsVersion(
  _: ConditionsState,
  form: FormData,
): Promise<ConditionsState> {
  return submitVersion(form);
}

export async function makeVersionCurrent(form: FormData): Promise<void> {
  return submitChoice(form);
}
