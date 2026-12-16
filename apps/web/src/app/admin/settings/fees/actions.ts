// The fee settings page's Server Action (Next.js). Keep its name: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { FeeState } from "@/features/fees/states";
import { submitFee } from "@/server/fee-forms";

export async function setFee(_: FeeState, form: FormData): Promise<FeeState> {
  return submitFee(form);
}
