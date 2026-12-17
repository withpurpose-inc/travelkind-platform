// What every form with several buttons on one record starts with: who is asking,
// which button sent it, and the record as it was shown.
import "server-only";
import type { Role } from "@travelkind/core";
import { intentOf } from "./form-text";
import { requireRole } from "./guard";
import { shownBy } from "./section-submission";

type Sent<Intent extends string> = Readonly<{
  role: Role;
  // Where they are brought back to after signing in.
  back: string;
  id: string;
  form: FormData;
  // The name the buttons share, and what each may be.
  control: string;
  intents: Readonly<Record<Intent, unknown>>;
}>;

export async function buttonSent<Intent extends string>({
  role,
  back,
  id,
  form,
  control,
  intents,
}: Sent<Intent>) {
  const actor = await requireRole(role, back);
  // No intent when nothing that is a button of the form sent it.
  return { actor, intent: intentOf(form, control, intents), shown: shownBy(id, form) };
}
