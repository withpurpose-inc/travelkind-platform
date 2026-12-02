import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { directoryCopy } from "@/features/directory/copy";
import { textOf } from "@/features/directory/text";
import { FormReview } from "@/features/forms/form-review";
import { FIELD_DISPLAYS } from "@/features/forms/inputs";
import { organisationAt, routes } from "@/features/site/routes";
import { formatDay } from "@/ui/day";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";

const { detail, organisations } = directoryCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: organisations.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function OrganisationDetail({
  params,
}: PageProps<"/admin/organisations/[id]">) {
  const { id } = await params;
  const actor = await requireRole("admin", organisationAt(id));
  const found = await getServices().directory.organisations.detail(actor, id);
  // Nothing for an ID that names no organisation, as for one that is none.
  if (!found) notFound();
  const { organisation, agreement, form, retired } = found;
  return (
    <section className="page-column max-w-195 py-12 wrap-anywhere wide:py-16">
      <PageLink href={routes.adminOrganisations} className="tap-target mb-6 text-note text-link">
        {detail.back}
      </PageLink>
      <SectionHeading level={1}>
        {textOf(organisation.details.organisation_name) ?? organisations.unnamed}
      </SectionHeading>
      <p className="mb-8 text-small">
        <span className="font-semibold">{detail.status}: </span>
        {organisations.statuses[organisation.status]}
      </p>
      <h2 className="mb-4 text-small font-semibold">{detail.answers}</h2>
      <FormReview form={form} answers={organisation.details} />
      {retired.length > 0 && (
        <section aria-labelledby="retired" className="mb-8">
          <h2 id="retired" className="mb-3 text-small font-semibold">
            {detail.retired}
          </h2>
          <dl className="grid gap-4">
            {retired.map(({ key, label, type, answer }) => (
              <div key={key}>
                <dt className="text-note font-semibold">{label}</dt>
                <dd className="text-small wrap-anywhere">{FIELD_DISPLAYS[type](answer)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section aria-labelledby="agreement">
        <h2 id="agreement" className="mb-3 text-small font-semibold">
          {detail.agreement}
        </h2>
        {agreement ? (
          <dl className="grid gap-3 text-small">
            <div>
              <dt className="text-note font-semibold">{detail.version}</dt>
              <dd>{agreement.conditionsLabel}</dd>
            </div>
            <div>
              <dt className="text-note font-semibold">{detail.signatory}</dt>
              <dd>{agreement.signatoryName}</dd>
            </div>
            <div>
              <dt className="text-note font-semibold">{detail.signedOn}</dt>
              <dd>{formatDay(agreement.signedAt)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-small">{detail.notSigned}</p>
        )}
      </section>
    </section>
  );
}
