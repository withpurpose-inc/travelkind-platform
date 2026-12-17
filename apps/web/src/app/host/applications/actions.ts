// The candidate decision's Server Action (Next.js). Keep its name: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { DecisionState } from "@/features/candidates/decision-state";
import { submitDecision } from "@/server/candidate-forms";

export async function decideOnCandidate(
  id: string,
  _: DecisionState,
  form: FormData,
): Promise<DecisionState> {
  return submitDecision(id, form);
}
