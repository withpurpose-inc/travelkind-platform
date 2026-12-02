// The signing form's Server Action (Next.js). Keep its name: a form already open
// names the one it sends to (docs/02, ADR-09).
"use server";

import type { SigningState } from "@/features/conditions/states";
import { submitSigning } from "@/server/conditions-forms";

export async function signTheConditions(_: SigningState, form: FormData): Promise<SigningState> {
  return submitSigning(form);
}
