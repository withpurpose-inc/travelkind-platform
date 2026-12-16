// Admin's overview, as the wireframe lays it out, of what the app holds so far.
// Placements and applications join it when they are built.
import type { Organisation, OrganisationCounts } from "@travelkind/core";
import { recordCopy } from "@/features/organisation/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { routes } from "@/features/site/routes";
import { conditionsCopy } from "@/features/conditions/copy";
import { feesCopy } from "@/features/fees/copy";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { Banner } from "@/ui/workspace/banner";
import { LinkCards } from "@/ui/link-cards";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { Stats } from "@/ui/workspace/stats";
import { adminCopy } from "./copy";
import { SETTINGS_LINKS } from "./links";
import { OrganisationProgress } from "./organisation-progress";

// How many organisations the overview shows: the rest are in the directory.
export const NEWEST_SHOWN = 5;

const { statuses } = recordCopy;

type Props = Readonly<{
  counts: OrganisationCounts;
  organisations: ReadonlyArray<Organisation>;
  // How many placements wait for review.
  awaiting: number;
  // Whether Hosts have conditions they can sign.
  signable: boolean;
  // Whether a fee has taken effect, which a Volunteer needs to commit.
  feeSet: boolean;
}>;

export function AdminOverview({ counts, organisations, awaiting, signable, feeSet }: Props) {
  const { eyebrow, title, intro, next, onboarding, settings } = adminCopy;
  const href = routes.adminOrganisations;
  // What needs doing first: a placement to review, else the organisations.
  const reviewing = awaiting > 0;
  const stats = [
    { label: reviewCopy.stat, value: awaiting, href: routes.adminPlacements },
    { label: adminCopy.counts.active, value: counts.active, href },
    { label: statuses.ready_to_sign, value: counts.ready_to_sign, href },
    { label: statuses.draft, value: counts.draft, href },
  ];
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} intro={intro} />
      {!signable && (
        <Banner
          tone="attention"
          title={conditionsCopy.admin.missing.title}
          action={{ href: routes.adminConditions, label: conditionsCopy.admin.missing.action }}
        >
          {conditionsCopy.admin.missing.body}
        </Banner>
      )}
      {!feeSet && (
        <Banner
          tone="attention"
          title={feesCopy.admin.missing.title}
          action={{ href: routes.adminFees, label: feesCopy.admin.missing.action }}
        >
          {feesCopy.admin.missing.body}
        </Banner>
      )}
      {reviewing ? (
        <ActionPanel
          eyebrow={reviewCopy.next.eyebrow}
          title={reviewCopy.next.title}
          body={reviewCopy.next.body(awaiting)}
          action={{ href: routes.adminPlacements, label: reviewCopy.next.action }}
        />
      ) : (
        <ActionPanel {...next} action={{ href, label: next.action }} />
      )}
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
