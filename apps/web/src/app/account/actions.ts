// The account page's Server Actions (Next.js). Keep their names: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { NameState } from "@/features/account/form-state";
import { submitName } from "@/server/own-account-forms";

export async function saveOwnName(_: NameState, form: FormData): Promise<NameState> {
  return submitName(form);
}
