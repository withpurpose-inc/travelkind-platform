import type { Metadata } from "next";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { wordingCopy } from "@/features/wording/copy";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { WordingForm } from "./_components/wording-form";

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
    <section className="page-column max-w-195 py-12 wrap-anywhere wide:py-16">
      <Eyebrow>{AREAS.admin.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{wordingCopy.title}</SectionHeading>
      <p className="mb-8 max-w-152.5 text-small">{wordingCopy.intro}</p>
      {sections.map(({ section, fields }, at) => (
        <details key={section.target.targetKey} className="mb-4">
          <summary className="tap-target font-semibold">
            {wordingCopy.section(at + 1, section.defaults.label)}
          </summary>
          <div className="mt-4">
            <WordingForm item={section} title={section.defaults.label} />
            {fields.map((field) => (
              <WordingForm key={field.target.targetKey} item={field} title={field.defaults.label} />
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}
