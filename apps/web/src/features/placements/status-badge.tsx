// Where a placement stands, in words and a colour.
import type { PlacementStatus } from "@travelkind/core";
import { LabelledStatus } from "@/ui/labelled-status";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";
import { placementsCopy } from "./copy";

const TONES: Readonly<Record<PlacementStatus, Tone>> = {
  draft: "neutral",
  submitted: "progress",
  under_review: "progress",
  changes_requested: "attention",
  published: "positive",
  archived: "neutral",
};

export const PlacementStatusBadge = ({ status }: Readonly<{ status: PlacementStatus }>) => (
  <LabelledStatus label={placementsCopy.status}>
    <StatusBadge tone={TONES[status]}>{placementsCopy.statuses[status]}</StatusBadge>
  </LabelledStatus>
);
