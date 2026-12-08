import type { Metadata } from "next";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { wordingCopy } from "@/features/wording/copy";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { WordingSections } from "@/features/wording/wording-sections";
import { PageHeader } from "@/ui/workspace/page-header";
import { sendOrganisationWording } from "./actions";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: wordingCopy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function OrganisationWording() {
  const actor = await requireRole("admin", routes.adminFormWording);
  const editable = await getServices().wording.editable(actor, "organisation_details");
  const sections = editable.outcome === "listed" ? editable.sections : [];
  return (
    <div className="max-w-195">
      <PageHeader
        eyebrow={AREAS.admin.eyebrow}
        title={wordingCopy.title}
        intro={wordingCopy.intro}
      />
      <WordingSections sections={sections} action={sendOrganisationWording} />
    </div>
  );
}
