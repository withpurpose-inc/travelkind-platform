// What Admin's support note does when it is sent. The rules are core's: this reads
// the form, asks as the Admin signed in, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import type { NoteState } from "@/features/admin-applications/note-state";
import { adminApplicationAt } from "@/features/site/routes";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

export async function submitNote(id: string, form: FormData): Promise<NoteState> {
  const actor = await requireRole("admin", adminApplicationAt(id));
  const typed = textOf(form, "note");
  const result = await getServices().applications.notes.add(actor, id, typed);
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  if (result.outcome === "refused") return { problem: result.findings[0]?.problem, typed };
  refresh();
  return { saved: true };
}
