// The newest organisations, and how far each has come.
import type { Organisation, OrganisationStatus } from "@travelkind/core";
import { directoryCopy } from "@/features/directory/copy";
import { textOf } from "@/features/directory/text";
import { organisationAt, routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { EmptyState } from "@/ui/workspace/empty-state";
import { StatusBadge, type Tone } from "@/ui/workspace/status-badge";
import { adminCopy } from "./copy";

const { organisations: words } = directoryCopy;

const STATUS_TONES: Readonly<Record<OrganisationStatus, Tone>> = {
  draft: "neutral",
  ready_to_sign: "attention",
  active: "positive",
};

function Row({ organisation }: Readonly<{ organisation: Organisation }>) {
  const { id, status, details } = organisation;
  const country = textOf(details.country_or_region);
  return (
    <li>
      <PageLink
        href={organisationAt(id)}
        className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-sunken"
      >
        <span className="min-w-0">
          <span className="block text-small font-semibold">
            {textOf(details.organisation_name) ?? words.unnamed}
          </span>
          {country && <span className="block text-caption">{country}</span>}
        </span>
        <StatusBadge tone={STATUS_TONES[status]}>{words.statuses[status]}</StatusBadge>
      </PageLink>
    </li>
  );
}

export function OrganisationProgress({
  organisations,
}: Readonly<{ organisations: ReadonlyArray<Organisation> }>) {
  if (organisations.length === 0) return <EmptyState>{words.none}</EmptyState>;
  return (
    <>
      <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-raised shadow-card">
        {organisations.map((organisation) => (
          <Row key={organisation.id} organisation={organisation} />
        ))}
      </ul>
      <PageLink href={routes.adminOrganisations} className="tap-target mt-2 text-note text-link">
        {adminCopy.onboarding.all}
      </PageLink>
    </>
  );
}
