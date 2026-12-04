// Admin's overview, as the wireframe lays it out, of what the app holds so far.
// Placements and applications join it when they are built.
import type { Organisation, OrganisationCounts } from "@travelkind/core";
import { directoryCopy } from "@/features/directory/copy";
import { routes } from "@/features/site/routes";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { LinkCards } from "@/ui/workspace/link-cards";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { Stats } from "@/ui/workspace/stats";
import { adminCopy } from "./copy";
import { SETTINGS_LINKS } from "./links";
import { OrganisationProgress } from "./organisation-progress";

// How many organisations the overview shows: the rest are in the directory.
export const NEWEST_SHOWN = 5;

const { statuses } = directoryCopy.organisations;

type Props = Readonly<{
  counts: OrganisationCounts;
  organisations: ReadonlyArray<Organisation>;
}>;

export function AdminOverview({ counts, organisations }: Props) {
  const { eyebrow, title, intro, next, onboarding, settings } = adminCopy;
  const href = routes.adminOrganisations;
  const stats = [
    { label: adminCopy.counts.active, value: counts.active, href },
    { label: statuses.ready_to_sign, value: counts.ready_to_sign, href },
    { label: statuses.draft, value: counts.draft, href },
  ];
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} intro={intro} />
      <ActionPanel {...next} action={{ href, label: next.action }} />
      <Stats label={adminCopy.counts.label} stats={stats} />
      <RecordSection title={onboarding.title} note={onboarding.note}>
        <OrganisationProgress organisations={organisations.slice(0, NEWEST_SHOWN)} />
      </RecordSection>
      <RecordSection title={settings}>
        <LinkCards links={SETTINGS_LINKS} />
      </RecordSection>
    </>
  );
}
