import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { conditionsCopy } from "@/features/conditions/copy";
import { ConditionsText } from "@/features/conditions/conditions-text";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";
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
    <section className="page-column max-w-195 py-12 wrap-anywhere wide:py-16">
      <PageLink href={routes.hostReview} className="tap-target mb-6 text-note text-link">
        {sign.back}
      </PageLink>
      <SectionHeading level={1}>{sign.title}</SectionHeading>
      {version ? (
        <>
          <p className="mb-4 text-note font-semibold">
            {sign.version}: {version.label}
          </p>
          <div className="mb-8 rounded-card border border-line bg-raised p-6">
            <ConditionsText body={version.body} />
          </div>
          <SignForm versionId={version.id} />
        </>
      ) : (
        <p className="text-small">{sign.none}</p>
      )}
    </section>
  );
}
