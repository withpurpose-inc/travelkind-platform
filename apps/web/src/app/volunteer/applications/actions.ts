// The Volunteer's answer's Server Action (Next.js). Keep its name: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { AnswerState } from "@/features/my-applications/answer-state";
import { submitAnswer } from "@/server/my-application-forms";

export async function answerApplication(
  id: string,
  _: AnswerState,
  form: FormData,
): Promise<AnswerState> {
  return submitAnswer(id, form);
}
