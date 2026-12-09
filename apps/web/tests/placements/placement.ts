// Placements a Host's page tests are given.
import type { Pictures, Placement, PlacementStatus, PlacementSubmission } from "@travelkind/core";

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
  images: [],
  ...changes,
});

// One photo, in the one size, as a page is given it.
export const WITH_PHOTO: Pictures = {
  photos: [
    {
      altText: "About photo",
      width: 20,
      height: 10,
      sources: [{ url: "https://files.test/p.jpg", width: 20 }],
    },
  ],
};
