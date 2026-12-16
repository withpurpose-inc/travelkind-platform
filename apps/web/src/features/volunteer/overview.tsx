// A Volunteer's dashboard, as the wireframe lays it out. Applications are empty
// until they are built.
import type { Form, Page, SavedEntry } from "@travelkind/core";
import { AREAS } from "@/features/roles/areas";
import { savedCopy } from "@/features/saved/copy";
import { SavedList } from "@/features/saved/saved-list";
import { routes } from "@/features/site/routes";
import { LabelledStatus } from "@/ui/labelled-status";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { StatusBadge } from "@/ui/workspace/status-badge";
import { Steps, type Step } from "@/ui/steps";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { volunteerCopy } from "./copy";

const { eyebrow, heading, intro, status, links, next, applications, journey } = volunteerCopy;

const SAVED_SECTION = "saved";

const linksWith = (saved: number) => [
  { href: routes.volunteer, label: links.overview },
  { href: routes.placements, label: links.find },
  { href: `${routes.volunteer}#${SAVED_SECTION}`, label: savedCopy.section, count: saved },
];

// Everyone starts by exploring: nothing further can be done yet.
const STEPS: ReadonlyArray<Step> = journey.stages.map((title, at) => ({
  title,
  state: at === 0 ? "current" : "upcoming",
}));

type Props = Readonly<{
  // Which answers of a saved placement are shown, the page of the list, and how
  // many are saved in all.
  form: Form;
  list: Page<SavedEntry>;
  saved: number;
}>;

export function VolunteerOverview({ form, list, saved }: Props) {
  return (
    <Workspace nav={<WorkspaceNav label={AREAS.volunteer.eyebrow} links={linksWith(saved)} />}>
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
      <RecordSection id={SAVED_SECTION} title={savedCopy.section}>
        <SavedList form={form} list={list} />
      </RecordSection>
      <RecordSection title={journey.title} note={journey.note}>
        <Steps steps={STEPS} done={journey.done} />
      </RecordSection>
    </Workspace>
  );
}
