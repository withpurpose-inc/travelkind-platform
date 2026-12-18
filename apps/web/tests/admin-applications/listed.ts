// Applications as Admin's page tests are given them.
import type {
  Application,
  ListedApplication,
  Placement,
  ReviewedApplication,
} from "@travelkind/core";
import { applied } from "../candidates/candidates";
import { placed } from "../placements/placement";

export const HOST_ID = "0b0e6f0c-5d3a-4a64-9a39-000000000001";

export const listed = (
  application: Partial<Application> = {},
  placement: Partial<Placement> = {},
): ListedApplication => ({
  application: applied("submitted", application),
  placement: placed("published", placement),
});

export const reviewed = (changes: Partial<ReviewedApplication> = {}): ReviewedApplication => ({
  ...listed({}, { organisationId: HOST_ID }),
  contact: { email: "volunteer@example.test" },
  notes: [],
  ...changes,
});
