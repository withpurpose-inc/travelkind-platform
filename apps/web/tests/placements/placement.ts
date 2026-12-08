// Placements a Host's page tests are given.
import type { Placement, PlacementStatus, PlacementSubmission } from "@travelkind/core";

export const placed = (
  status: PlacementStatus = "draft",
  changes: Partial<Placement> = {},
): Placement => ({
  id: "p1",
  version: 4,
  organisationId: "o1",
  number: 7,
  status,
  answers: { title: "Made-up placement" },
  formVersion: 1,
  updatedAt: new Date("2030-01-02T10:30:00Z"),
  ...changes,
});

export const sentIn = (changes: Partial<PlacementSubmission> = {}): PlacementSubmission => ({
  id: "s1",
  placementId: "p1",
  submittedBy: "u1",
  submittedAt: new Date("2030-01-01T09:00:00Z"),
  answers: {},
  formVersion: 1,
  ...changes,
});
