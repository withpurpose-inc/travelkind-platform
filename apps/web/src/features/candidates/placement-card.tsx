// One placement's applications: how many there are and wait, and the ones shown.
import type { ApplicationCounts, Placement } from "@travelkind/core";
import type { ReactNode } from "react";
import { totalOf } from "@/features/applications/totals";
import { headingOf } from "@/features/placements/names";
import { Card } from "@/ui/workspace/card";
import { candidatesCopy } from "./copy";

type Props = Readonly<{
  placement: Placement;
  counts: ApplicationCounts;
  level?: 2 | 3;
  children: ReactNode;
}>;

export function PlacementCard({ placement, counts, level, children }: Props) {
  return (
    <Card title={headingOf(placement)} level={level}>
      <p className="mb-4 text-note">
        {candidatesCopy.tally(counts.submitted ?? 0, totalOf(counts))}
      </p>
      {children}
    </Card>
  );
}
