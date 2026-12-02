import { sectionState } from "@travelkind/core";
import type { Metadata } from "next";
import { formsCopy } from "@/features/forms/copy";
import { SectionForm } from "@/features/forms/section-form";
import { hostCopy, organisationCopy } from "@/features/host/copy";
import { accountCopy } from "@/features/account/copy";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Eyebrow } from "@/ui/eyebrow";
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";
import { notFound } from "next/navigation";
import { saveOrganisationSection } from "./actions";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: organisationCopy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Organisation() {
  const actor = await requireRole("host_member", routes.hostOrganisation);
  const own = await getServices().organisations.own(actor);
  if (own.outcome === "denied") notFound();
  const organisation = own.outcome === "found" ? own.organisation : undefined;
  const form = await getServices().wording.form("organisation_details");
  const answers = organisation?.details ?? {};
  const states = form.sections.map((section) => sectionState(section, answers));
  // Where to carry on: the first section that is not complete.
  const next = states.findIndex((state) => state !== "complete");
  return (
    <section className="page-column max-w-195 py-12 wrap-anywhere wide:py-16">
      <PageLink href={routes.host} className="tap-target mb-6 text-note text-link">
        {organisationCopy.back}
      </PageLink>
      <Eyebrow>{organisationCopy.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{organisationCopy.title}</SectionHeading>
      <p className="mb-8 max-w-152.5">{organisationCopy.intro}</p>
      {form.sections.map((section, at) => (
        <details
          key={section.key}
          open={at === next}
          className="mb-4 rounded-card border border-line bg-raised p-5"
        >
          <summary className="tap-target flex flex-wrap items-center justify-between gap-3 font-semibold">
            <span>{organisationCopy.section(at + 1, section.wording.label)}</span>
            <span className="text-note font-normal">
              <span className="sr-only">{formsCopy.stateLabel}: </span>
              {formsCopy.states[states[at]]}
            </span>
          </summary>
          <SectionForm
            section={section}
            answers={answers}
            formVersion={form.version}
            recordVersion={organisation?.version}
            action={saveOrganisationSection}
            sendingLabel={accountCopy.sending}
          />
        </details>
      ))}
      {organisation && (
        <PageLink href={routes.hostReview} className="tap-target text-link underline">
          {hostCopy.actions.ready_to_sign.link}
        </PageLink>
      )}
    </section>
  );
}
