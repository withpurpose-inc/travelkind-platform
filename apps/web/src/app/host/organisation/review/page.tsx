import { currentForm } from "@travelkind/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormReview } from "@/features/forms/form-review";
import { organisationCopy } from "@/features/host/copy";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { ActionLink } from "@/ui/action-link";
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";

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
  return (
    <section className="page-column max-w-195 py-12 wrap-anywhere wide:py-16">
      <PageLink href={routes.host} className="tap-target mb-6 text-note text-link">
        {organisationCopy.back}
      </PageLink>
      <SectionHeading level={1}>{review.title}</SectionHeading>
      <FormReview form={currentForm("organisation_details")} answers={own.organisation.details} />
      <div className="flex flex-col gap-4">
        <ActionLink href={routes.hostOrganisation}>{review.edit}</ActionLink>
        {own.organisation.status === "ready_to_sign" && (
          <ActionLink href={routes.hostSign}>{organisationCopy.sign}</ActionLink>
        )}
      </div>
    </section>
  );
}
