import type { Metadata } from "next";
import { FormSections } from "@/features/forms/form-sections";
import { HostJourney } from "@/features/host/journey";
import { hostCopy, organisationCopy } from "@/features/host/copy";
import { accountCopy } from "@/features/account/copy";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { ActionLink } from "@/ui/action-link";
import { BackLink } from "@/ui/back-link";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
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
  return (
    <div className="page-column grid gap-8 py-6 wrap-anywhere wide:py-10 roomy:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">
        <BackLink href={routes.host}>{organisationCopy.back}</BackLink>
        <PageHeader
          eyebrow={organisationCopy.eyebrow}
          title={organisationCopy.title}
          intro={organisationCopy.intro}
        />
        <FormSections
          form={form}
          answers={organisation?.details ?? {}}
          stage="signing"
          recordVersion={organisation?.version}
          action={saveOrganisationSection}
          sendingLabel={accountCopy.sending}
        />
        {organisation && (
          <div className="mt-6">
            <ActionLink href={routes.hostReview}>{hostCopy.actions.ready_to_sign.link}</ActionLink>
          </div>
        )}
      </div>
      <aside>
        <Card title={organisationCopy.journey}>
          <HostJourney active={organisation?.status === "active"} />
          <p className="mt-5 text-caption">{hostCopy.journey.note}</p>
        </Card>
      </aside>
    </div>
  );
}
