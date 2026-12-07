import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormReview } from "@/features/forms/form-review";
import { organisationCopy } from "@/features/host/copy";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { ActionLink } from "@/ui/action-link";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { BackLink } from "@/ui/back-link";
import { PageLink } from "@/ui/page-link";
import { NarrowPage } from "@/ui/workspace/narrow-page";
import { PageHeader } from "@/ui/workspace/page-header";

const { review } = organisationCopy;

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: review.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function ReviewOrganisation() {
  const actor = await requireRole("host_member", routes.hostReview);
  const own = await getServices().organisations.own(actor);
  // Nothing to review until something is saved.
  if (own.outcome !== "found") notFound();
  const form = await getServices().wording.form("organisation_details");
  return (
    <NarrowPage>
      <BackLink href={routes.host}>{organisationCopy.back}</BackLink>
      <PageHeader eyebrow={organisationCopy.eyebrow} title={review.title} />
      <FormReview form={form} answers={own.organisation.details} />
      <div className="mt-6 flex flex-wrap items-center gap-4">
        {own.organisation.status === "ready_to_sign" && (
          <ActionLink href={routes.hostSign}>{organisationCopy.sign}</ActionLink>
        )}
        <PageLink href={routes.hostOrganisation} className={SECONDARY_STYLE}>
          {review.edit}
        </PageLink>
      </div>
    </NarrowPage>
  );
}
