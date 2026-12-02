import { currentForm, entryOf, findingsFor, type OrganisationStatus } from "@travelkind/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hostCopy } from "@/features/host/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { ActionLink } from "@/ui/action-link";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";

const { title } = AREAS.host_member;
const DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

// What the organisation's details are called wherever they show.
const shown = (answer: unknown) => (typeof answer === "string" ? answer : undefined);

export default async function HostDashboard() {
  const actor = await requireRole("host_member", routes.host);
  const own = await getServices().organisations.own(actor);
  if (own.outcome === "denied") notFound();
  const organisation = own.outcome === "found" ? own.organisation : undefined;
  const status: OrganisationStatus | "none" = organisation?.status ?? "none";
  const action = hostCopy.actions[status];
  const details = organisation?.details ?? {};
  // An active Host is asked for what the form has come to require.
  const signature = organisation ? await getServices().organisations.signature(actor) : undefined;
  const missing =
    organisation?.status === "active"
      ? findingsFor(currentForm("organisation_details"), details, "signing")
      : [];
  return (
    <section className="page-column py-12 wrap-anywhere wide:py-16">
      <Eyebrow>{hostCopy.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{title}</SectionHeading>
      <p className="mb-8 text-small">
        <span className="font-semibold">{hostCopy.statusLabel}: </span>
        {status === "none" ? hostCopy.notStarted : hostCopy.statuses[status]}
      </p>
      <div className="mb-8 max-w-152.5 rounded-card border border-line bg-raised p-6">
        <p className="mb-2 text-note font-semibold">{hostCopy.nextAction}</p>
        <h2 className="mb-3 text-small font-semibold">{action.title}</h2>
        <p className="mb-5 text-small">{action.body}</p>
        <ActionLink
          href={
            status === "none" || status === "draft" ? routes.hostOrganisation : routes.hostReview
          }
        >
          {action.link}
        </ActionLink>
      </div>
      {missing.length > 0 && (
        <div role="note" className="mb-8 max-w-152.5 rounded-card border border-line-danger p-6">
          <h2 className="mb-3 text-small font-semibold">{hostCopy.newlyRequired.title}</h2>
          <p className="mb-5 text-small">{hostCopy.newlyRequired.body}</p>
          <ActionLink href={routes.hostOrganisation}>{hostCopy.newlyRequired.link}</ActionLink>
        </div>
      )}
      {signature && (
        <section aria-labelledby="agreement" className="mb-8 max-w-152.5">
          <h2 id="agreement" className="mb-3 text-small font-semibold">
            {hostCopy.agreement.title}
          </h2>
          <dl className="grid gap-3 text-small">
            <div>
              <dt className="text-note font-semibold">{hostCopy.agreement.version}</dt>
              <dd>{signature.conditionsLabel}</dd>
            </div>
            <div>
              <dt className="text-note font-semibold">{hostCopy.agreement.signatory}</dt>
              <dd>{signature.signatoryName}</dd>
            </div>
            <div>
              <dt className="text-note font-semibold">{hostCopy.agreement.signedOn}</dt>
              <dd>{DAY.format(signature.signedAt)}</dd>
            </div>
          </dl>
        </section>
      )}
      <section aria-labelledby="placements" className="mb-8 max-w-152.5">
        <h2 id="placements" className="mb-3 text-small font-semibold">
          {hostCopy.placements.title}
        </h2>
        <p className="text-small">
          <span className="font-semibold">{hostCopy.placements.create}</span>{" "}
          {status === "active" ? hostCopy.placements.active : hostCopy.placements.locked}
        </p>
      </section>
      {organisation && (
        <section aria-labelledby="profile" className="max-w-152.5">
          <h2 id="profile" className="mb-3 text-small font-semibold">
            {hostCopy.profile.title}
          </h2>
          <dl className="grid gap-3 text-small">
            <div>
              <dt className="text-note font-semibold">{hostCopy.profile.name}</dt>
              <dd>{shown(entryOf(details, "organisation_name")) ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-note font-semibold">{hostCopy.profile.country}</dt>
              <dd>{shown(entryOf(details, "country_or_region")) ?? "—"}</dd>
            </div>
          </dl>
        </section>
      )}
    </section>
  );
}
