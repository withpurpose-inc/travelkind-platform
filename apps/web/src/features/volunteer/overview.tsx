// A Volunteer's dashboard, as the wireframe lays it out.
import type { ApplicationCounts, Form, MyListed, Page, SavedEntry } from "@travelkind/core";
import { totalOf } from "@/features/applications/totals";
import { ApplicationRows } from "@/features/my-applications/application-rows";
import { myApplicationsCopy } from "@/features/my-applications/copy";
import { titleOf } from "@/features/placements/names";
import { savedCopy } from "@/features/saved/copy";
import { SavedList } from "@/features/saved/saved-list";
import { routes, volunteerApplicationAt } from "@/features/site/routes";
import { LabelledStatus } from "@/ui/labelled-status";
import { MoreLink } from "@/ui/workspace/more-link";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { Stats } from "@/ui/workspace/stats";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { Steps, stepsAt } from "@/ui/steps";
import { volunteerCopy } from "./copy";
import { stageOf } from "./journey";
import { SAVED_HREF, SAVED_SECTION, VolunteerFrame } from "./volunteer-frame";

const { eyebrow, heading, intro, status, next, offer, stats, journey } = volunteerCopy;

// How many applications the dashboard shows: the rest are on their own page.
const SHOWN = 3;

type Props = Readonly<{
  // Which answers of a saved placement are shown, the page of the list, and how
  // many are saved in all.
  form: Form;
  list: Page<SavedEntry>;
  saved: number;
  // Their applications by status, the latest of them, and one that waits on them.
  counts: ApplicationCounts;
  latest: ReadonlyArray<MyListed>;
  selected?: MyListed;
}>;

function NextAction({ selected }: Pick<Props, "selected">) {
  if (!selected) {
    return <ActionPanel {...next} action={{ href: routes.placements, label: next.action }} />;
  }
  return (
    <ActionPanel
      eyebrow={next.eyebrow}
      title={offer.title(titleOf(selected.placement.answers))}
      body={offer.body}
      action={{ href: volunteerApplicationAt(selected.application.id), label: offer.action }}
    />
  );
}

export function VolunteerOverview({ form, list, saved, counts, latest, selected }: Props) {
  const applications = totalOf(counts);
  return (
    <VolunteerFrame saved={saved} applications={applications}>
      <PageHeader
        eyebrow={eyebrow}
        title={heading}
        intro={intro}
        aside={
          applications === 0 ? (
            <p>
              <LabelledStatus label={status.label}>
                <StatusBadge tone="neutral">{status.new}</StatusBadge>
              </LabelledStatus>
            </p>
          ) : undefined
        }
      />
      <NextAction selected={selected} />
      {saved + applications > 0 && (
        <Stats
          label={stats.label}
          stats={[
            { label: stats.saved, value: saved, href: SAVED_HREF },
            { label: stats.applications, value: applications, href: routes.volunteerApplications },
          ]}
        />
      )}
      <RecordSection title={myApplicationsCopy.title}>
        {latest.length === 0 ? (
          <EmptyState>{myApplicationsCopy.none}</EmptyState>
        ) : (
          <ApplicationRows applications={latest.slice(0, SHOWN)} level={3} />
        )}
        {applications > SHOWN && (
          <MoreLink href={routes.volunteerApplications}>{myApplicationsCopy.every}</MoreLink>
        )}
      </RecordSection>
      <RecordSection id={SAVED_SECTION} title={savedCopy.section}>
        <SavedList form={form} list={list} />
      </RecordSection>
      <RecordSection title={journey.title} note={journey.note}>
        <Steps done={journey.done} steps={stepsAt(journey.stages, stageOf(counts))} />
      </RecordSection>
    </VolunteerFrame>
  );
}
