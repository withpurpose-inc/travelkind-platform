// The placement wording page's Server Action (Next.js). Keep its name: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import { routes } from "@/features/site/routes";
import type { WordingState } from "@/features/wording/states";
import { submitWording } from "@/server/wording-forms";

export async function sendPlacementWording(_: WordingState, form: FormData): Promise<WordingState> {
  return submitWording("placement", routes.adminPlacementWording, form);
}
