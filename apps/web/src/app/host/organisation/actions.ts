// The organisation form's Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import type { SectionFormState } from "@/features/forms/state";
import { submitSection } from "@/server/organisation-forms";

export async function saveOrganisationSection(
  _: SectionFormState,
  form: FormData,
): Promise<SectionFormState> {
  return submitSection(form);
}
