// Where an organisation stands, as every view of it shows it.
import type { OrganisationStatus } from "@travelkind/core";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";
import { recordCopy } from "./copy";

const TONES: Readonly<Record<OrganisationStatus, Tone>> = {
  draft: "neutral",
  ready_to_sign: "attention",
  active: "positive",
};

export const OrganisationStatusBadge = ({ status }: Readonly<{ status: OrganisationStatus }>) => (
  <StatusBadge tone={TONES[status]}>{recordCopy.statuses[status]}</StatusBadge>
);
