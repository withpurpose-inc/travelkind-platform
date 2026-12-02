// What the organisation form does when a section is sent. The rules are core's:
// this reads the form, asks, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { FORM_CONTROL, type SectionFormState } from "@/features/forms/state";
import { routes } from "@/features/site/routes";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

const CONTROLS: ReadonlyArray<string> = Object.values(FORM_CONTROL);

// Every entry that is text: a form can hold files too, which are no answer.
function entriesOf(form: FormData): Record<string, string> {
  const entries: Record<string, string> = {};
  if (!(form instanceof FormData)) return entries;
  for (const [name, value] of form.entries()) {
    if (typeof value === "string" && !CONTROLS.includes(name)) entries[name] = value;
  }
  return entries;
}

// A version sent with the form, or nothing when it is missing or no number.
const versionOf = (form: FormData, name: string): number | undefined => {
  const text = textOf(form, name);
  return /^\d+$/.test(text) ? Number(text) : undefined;
};

export async function submitSection(form: FormData): Promise<SectionFormState> {
  const actor = await requireRole("host_member", routes.hostOrganisation);
  const entries = entriesOf(form);
  const submission = {
    // A form that names no version is of none that exists.
    version: versionOf(form, FORM_CONTROL.formVersion) ?? 0,
    sections: [textOf(form, FORM_CONTROL.section)],
    entries,
    organisationVersion: versionOf(form, FORM_CONTROL.recordVersion),
  };
  const link = new URL(routes.hostReview, getServices().app.url).toString();
  const result = await getServices().organisations.save(actor, submission, link);
  if (result.outcome === "denied") notFound();
  if (result.outcome === "refused") {
    const problems = Object.fromEntries(result.findings.map(({ key, problem }) => [key, problem]));
    return { problems, entries };
  }
  refresh();
  if (result.outcome === "saved") return { saved: true };
  return { stale: result.outcome, entries };
}
