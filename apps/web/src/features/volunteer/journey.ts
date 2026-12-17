// Where a Volunteer has got to on the way to a placement: as far as the most
// advanced of their applications.
import type { ApplicationCounts, ApplicationStatus } from "@travelkind/core";

// The stage each status has them at, by its place among the journey's stages.
const STAGE: Readonly<Partial<Record<ApplicationStatus, number>>> = {
  draft: 1,
  submitted: 2,
  selected: 3,
  committed: 4,
  paid: 5,
};

export const stageOf = (counts: ApplicationCounts) =>
  Math.max(
    0,
    ...(Object.keys(counts) as ApplicationStatus[])
      .filter((status) => counts[status])
      .map((status) => STAGE[status] ?? 0),
  );
