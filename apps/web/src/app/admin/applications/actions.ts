// The support note's Server Action (Next.js). Keep its name: a form already open
// names the one it sends to (docs/02, ADR-09).
"use server";

import type { NoteState } from "@/features/admin-applications/note-state";
import { submitNote } from "@/server/support-note-forms";

export async function addSupportNote(id: string, _: NoteState, form: FormData): Promise<NoteState> {
  return submitNote(id, form);
}
