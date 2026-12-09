// The placement review's Server Actions (Next.js). Keep their names: a form
// already open names the one it sends to (docs/02, ADR-09).
"use server";

import type { ReviewState } from "@/features/placement-review/decision-state";
import { submitReview } from "@/server/placement-review-forms";

export async function reviewPlacement(
  id: string,
  _: ReviewState,
  form: FormData,
): Promise<ReviewState> {
  return submitReview(id, form);
}
