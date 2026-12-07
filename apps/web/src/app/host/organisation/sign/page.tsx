import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { conditionsCopy } from "@/features/conditions/copy";
import { ConditionsText } from "@/features/conditions/conditions-text";
import { organisationCopy } from "@/features/host/copy";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { BackLink } from "@/ui/back-link";
import { PADDED_PANEL } from "@/ui/surface";
import { Card } from "@/ui/workspace/card";
import { EmptyState } from "@/ui/workspace/empty-state";
import { NarrowPage } from "@/ui/workspace/narrow-page";
import { PageHeader } from "@/ui/workspace/page-header";
import { SignForm } from "./_components/sign-form";

const { sign } = conditionsCopy;

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: sign.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function SignConditions() {
  const actor = await requireRole("host_member", routes.hostSign);
  const { organisations } = getServices();
  const own = await organisations.own(actor);
  // Only an organisation that is ready to sign has anything to sign.
  if (own.outcome !== "found" || own.organisation.status !== "ready_to_sign") notFound();
  const version = await organisations.toSign(actor);
  return (
    <NarrowPage>
      <BackLink href={routes.hostReview}>{sign.back}</BackLink>
      <PageHeader eyebrow={organisationCopy.eyebrow} title={sign.title} />
      {version ? (
        <>
          <Card title={`${sign.version}: ${version.label}`}>
            <ConditionsText body={version.body} />
          </Card>
          <div className={PADDED_PANEL}>
            <SignForm versionId={version.id} />
          </div>
        </>
      ) : (
        <EmptyState>{sign.none}</EmptyState>
      )}
    </NarrowPage>
  );
}
