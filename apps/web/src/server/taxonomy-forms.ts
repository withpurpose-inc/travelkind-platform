// What the lists page's forms do when they are sent. The rules are core's: this
// reads the form, asks, and says what came of it.
import "server-only";
import { isTaxonomyKind, type TermAdded, type TermChanged } from "@travelkind/core";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { routes } from "@/features/site/routes";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import type { TermState } from "@/features/taxonomy/states";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

const { add, list } = taxonomyCopy.admin;

// The term a form is about, as the page showed it.
const shownOf = (form: FormData) => ({
  id: textOf(form, "id"),
  version: Number(textOf(form, "version")),
});

// What a change came to: the page is read again whatever happened, since what
// Admin saw may not be what is there.
function told(result: TermAdded | TermChanged, done: string, typed: string): TermState {
  // Someone who may not is sent away by requireRole before here.
  if (result.outcome === "denied") notFound();
  refresh();
  if (result.outcome === "invalid") return { problem: result.problem, typed };
  if (result.outcome === "stale" || result.outcome === "none") return { problem: "stale" };
  return { done: result.outcome === "unchanged" ? undefined : done };
}

export async function submitTermAdded(form: FormData): Promise<TermState> {
  const kind = textOf(form, "kind");
  const typed = textOf(form, "label");
  const actor = await requireRole("admin", routes.adminTaxonomy);
  if (!isTaxonomyKind(kind)) notFound();
  const result = await getServices().taxonomy.add(actor, kind, typed);
  return told(result, result.outcome === "added" ? add.done(result.term.label) : "", typed);
}

export async function submitTermRenamed(form: FormData): Promise<TermState> {
  const typed = textOf(form, "label");
  const actor = await requireRole("admin", routes.adminTaxonomy);
  const result = await getServices().taxonomy.rename(actor, shownOf(form), typed);
  return told(result, list.renamed, typed);
}

export async function submitTermStanding(form: FormData): Promise<TermState> {
  const actor = await requireRole("admin", routes.adminTaxonomy);
  const { taxonomy } = getServices();
  const change = textOf(form, "to") === "retired" ? taxonomy.retire : taxonomy.restore;
  return told(await change(actor, shownOf(form)), "", "");
}
