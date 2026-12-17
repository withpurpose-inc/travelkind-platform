// Where an application stands, in words and a colour. The words are each
// audience's own: what is waited for reads differently to the one it waits on.
import type { ApplicationStatus } from "@travelkind/core";
import { LabelledStatus } from "@/ui/labelled-status";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";

const TONES: Readonly<Record<ApplicationStatus, Tone>> = {
  draft: "neutral",
  submitted: "progress",
  selected: "attention",
  not_selected: "neutral",
  declined: "neutral",
  withdrawn: "neutral",
  committed: "positive",
  paid: "positive",
  cancelled: "neutral",
};

type StatusWords = Readonly<{
  label: string;
  statuses: Readonly<Record<ApplicationStatus, string>>;
}>;

type Props = Readonly<{ status: ApplicationStatus; words: StatusWords }>;

export const ApplicationStatusBadge = ({ status, words }: Props) => (
  <LabelledStatus label={words.label}>
    <StatusBadge tone={TONES[status]}>{words.statuses[status]}</StatusBadge>
  </LabelledStatus>
);
