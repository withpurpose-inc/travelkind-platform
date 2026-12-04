import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { directoryCopy } from "@/features/directory/copy";
import { OrganisationStatusBadge } from "@/features/directory/status";
import { textOf } from "@/features/directory/text";
import { FormReview } from "@/features/forms/form-review";
import { FIELD_DISPLAYS } from "@/features/forms/inputs";
import { AREAS } from "@/features/roles/areas";
import { organisationAt, routes } from "@/features/site/routes";
import { formatDay } from "@/ui/day";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { BackLink } from "@/ui/back-link";
import { DetailsList } from "@/ui/details-list";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";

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
    <div className="max-w-195">
      <BackLink href={routes.adminOrganisations}>{detail.back}</BackLink>
      <PageHeader
        eyebrow={AREAS.admin.eyebrow}
        title={textOf(organisation.details.organisation_name) ?? organisations.unnamed}
        aside={
          <p>
            <span className="sr-only">{detail.status}: </span>
            <OrganisationStatusBadge status={organisation.status} />
          </p>
        }
      />
      <Card title={detail.agreement}>
        {agreement ? (
          <DetailsList
            details={[
              { term: detail.version, value: agreement.conditionsLabel },
              { term: detail.signatory, value: agreement.signatoryName },
              { term: detail.signedOn, value: formatDay(agreement.signedAt) },
            ]}
          />
        ) : (
          <p className="text-small">{detail.notSigned}</p>
        )}
      </Card>
      <RecordSection title={detail.answers}>
        <FormReview form={form} answers={organisation.details} level={3} />
        {retired.length > 0 && (
          <Card title={detail.retired} level={3}>
            <DetailsList
              details={retired.map(({ label, type, answer }) => ({
                term: label,
                value: FIELD_DISPLAYS[type](answer),
              }))}
            />
          </Card>
        )}
      </RecordSection>
    </div>
  );
}
