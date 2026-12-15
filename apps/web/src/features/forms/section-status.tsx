// How far a section of a form is filled in, as a badge.
import type { SectionState } from "@travelkind/core";
import { LabelledStatus } from "@/ui/labelled-status";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";
import { formsCopy } from "./copy";

const TONES: Readonly<Record<SectionState, Tone>> = {
  not_started: "neutral",
  in_progress: "progress",
  complete: "positive",
};

export const SectionStatus = ({ state }: Readonly<{ state: SectionState }>) => (
  <LabelledStatus label={formsCopy.stateLabel}>
    <StatusBadge tone={TONES[state]}>{formsCopy.states[state]}</StatusBadge>
  </LabelledStatus>
);
