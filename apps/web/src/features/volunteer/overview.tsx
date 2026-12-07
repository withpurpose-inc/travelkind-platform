// A Volunteer's dashboard, as the wireframe lays it out. Applications and saved
// placements are empty until they are built.
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { LabelledStatus } from "@/ui/labelled-status";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { Steps, type Step } from "@/ui/workspace/steps";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { volunteerCopy } from "./copy";

const { eyebrow, heading, intro, status, links, next, applications, saved, journey } =
  volunteerCopy;

const LINKS = [
  { href: routes.volunteer, label: links.overview },
  { href: routes.placements, label: links.find },
];

// Everyone starts by exploring: nothing further can be done yet.
const STEPS: ReadonlyArray<Step> = journey.stages.map((title, at) => ({
  title,
  state: at === 0 ? "current" : "upcoming",
}));

export function VolunteerOverview() {
  return (
    <Workspace nav={<WorkspaceNav label={AREAS.volunteer.eyebrow} links={LINKS} />}>
      <PageHeader
        eyebrow={eyebrow}
        title={heading}
        intro={intro}
        aside={
          <p>
            <LabelledStatus label={status.label}>
              <StatusBadge tone="neutral">{status.new}</StatusBadge>
            </LabelledStatus>
          </p>
        }
      />
      <ActionPanel {...next} action={{ href: routes.placements, label: next.action }} />
      <RecordSection title={applications.title}>
        <EmptyState>{applications.none}</EmptyState>
      </RecordSection>
      <RecordSection title={saved.title}>
        <EmptyState>{saved.none}</EmptyState>
      </RecordSection>
      <RecordSection title={journey.title} note={journey.note}>
        <Steps steps={STEPS} done={journey.done} />
      </RecordSection>
    </Workspace>
  );
}
