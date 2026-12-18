// Admin's overview, as the wireframe lays it out: what needs doing, the numbers,
// and the latest of what has come in.
import type { ListedApplication, Organisation, OrganisationCounts } from "@travelkind/core";
import { applicationColumns, rowsOf } from "@/features/admin-applications/columns";
import { adminApplicationsCopy } from "@/features/admin-applications/copy";
import { recordCopy } from "@/features/organisation/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { routes } from "@/features/site/routes";
import { conditionsCopy } from "@/features/conditions/copy";
import { feesCopy } from "@/features/fees/copy";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { Banner } from "@/ui/workspace/banner";
import { LinkCards } from "@/ui/link-cards";
import { DataTable } from "@/ui/workspace/data-table";
import { EmptyState } from "@/ui/workspace/empty-state";
import { MoreLink } from "@/ui/workspace/more-link";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { Stats } from "@/ui/workspace/stats";
import { adminCopy } from "./copy";
import { SETTINGS_LINKS } from "./links";
import { OrganisationProgress } from "./organisation-progress";

// How many organisations, and applications, the overview shows: the rest are in
// their own lists.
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
  // The applications sent: how many, and the latest changed.
  applications: Readonly<{
    total: number;
    latest: ReadonlyArray<ListedApplication>;
    // Each Host's name by its organisation's ID.
    hosts: ReadonlyMap<string, string>;
  }>;
}>;

function RecentApplications({ latest, hosts }: Props["applications"]) {
  const { recent, none } = adminApplicationsCopy;
  return (
    <RecordSection title={recent.title}>
      {latest.length === 0 ? (
        <EmptyState>{none}</EmptyState>
      ) : (
        <>
          <DataTable
            label={recent.title}
            columns={applicationColumns(hosts)}
            rows={rowsOf(latest.slice(0, NEWEST_SHOWN))}
          />
          <MoreLink href={routes.adminApplications}>{recent.all}</MoreLink>
        </>
      )}
    </RecordSection>
  );
}

export function AdminOverview(props: Props) {
  const { counts, organisations, awaiting, signable, feeSet, applications } = props;
  const { eyebrow, title, intro, next, onboarding, settings } = adminCopy;
  const href = routes.adminOrganisations;
  // What needs doing first: a placement to review, else the organisations.
  const reviewing = awaiting > 0;
  const stats = [
    { label: reviewCopy.stat, value: awaiting, href: routes.adminPlacements },
    {
      label: adminApplicationsCopy.stat,
      value: applications.total,
      href: routes.adminApplications,
    },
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
      <RecentApplications {...applications} />
      <RecordSection title={onboarding.title} note={onboarding.note}>
        <OrganisationProgress organisations={organisations.slice(0, NEWEST_SHOWN)} />
      </RecordSection>
      <RecordSection title={settings}>
        <LinkCards links={SETTINGS_LINKS} />
      </RecordSection>
    </>
  );
}
