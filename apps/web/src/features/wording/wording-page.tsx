// Admin's pages for the wording of a form: the same for every form, told which. The form's own rules and the Admin check are core's and the guard's.
import type { Metadata } from "next";
import { AREAS } from "@/features/roles/areas";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { PageHeader } from "@/ui/workspace/page-header";
import { wordingCopy } from "./copy";
import { WORDING_FORMS, type WordingFormKey } from "./forms";
import type { WordingAction } from "./states";
import { WordingSections } from "./wording-sections";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function wordingMetadata(formKey: WordingFormKey): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: wordingCopy.forms[formKey].title } : {};
}

// What the page for a form's wording shows, once it is known who asks.
export async function wordingPage(formKey: WordingFormKey, action: WordingAction) {
  const actor = await requireRole("admin", WORDING_FORMS[formKey].page);
  const editable = await getServices().wording.editable(actor, formKey);
  const sections = editable.outcome === "listed" ? editable.sections : [];
  const { title, intro } = wordingCopy.forms[formKey];
  return (
    <div className="max-w-195">
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={title} intro={intro} />
      <WordingSections sections={sections} action={action} />
    </div>
  );
}
