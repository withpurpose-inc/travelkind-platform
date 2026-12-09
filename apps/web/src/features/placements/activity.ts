// What has happened to a placement, as far as its Host may be told, newest first.
import { statusAfter, type PlacementRecord } from "@travelkind/core";
import type { TimelineEntry } from "@/ui/timeline";
import { placementsCopy } from "./copy";

const { events } = placementsCopy.progress;

export function activityOf({ placement, submissions }: PlacementRecord): TimelineEntry[] {
  // Each submission, the latest first, and what came of it after.
  const happened = submissions.flatMap(({ submittedAt, decision, decidedAt }): TimelineEntry[] => [
    ...(decision && decidedAt ? [{ title: events[decision], at: decidedAt }] : []),
    { title: events.submitted, at: submittedAt },
  ]);
  // Changes saved since are the newest, while they can still be made.
  const saved =
    statusAfter(placement.status, "save") && placement.updatedAt > (happened[0]?.at ?? new Date(0))
      ? [{ title: events.saved, at: placement.updatedAt }]
      : [];
  return [...saved, ...happened];
}
