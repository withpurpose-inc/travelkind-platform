// Applications as a Host's page tests are given them.
import type { Application, ApplicationStatus, Candidate, CandidateGroup } from "@travelkind/core";
import { placed } from "../placements/placement";

export const applied = (
  status: ApplicationStatus = "submitted",
  changes: Partial<Application> = {},
): Application => ({
  id: "a1",
  version: 3,
  number: 5,
  placementId: "p1",
  placementSubmissionId: "s1",
  volunteerId: "v1",
  status,
  answers: { name: "Made-up Person", experience: "Made-up years." },
  formVersion: 1,
  submittedAt: new Date("2030-01-02T09:00:00Z"),
  createdAt: new Date("2030-01-01T09:00:00Z"),
  updatedAt: new Date("2030-01-02T09:00:00Z"),
  ...changes,
});

export const candidateOf = (
  status: ApplicationStatus = "submitted",
  changes: Partial<Candidate> = {},
  application: Partial<Application> = {},
): Candidate => ({
  application: applied(status, application),
  placement: placed("published"),
  mayDecide: status === "submitted",
  ...changes,
});

export const group = (
  latest: ReadonlyArray<Application>,
  changes: Partial<CandidateGroup> = {},
): CandidateGroup => ({
  placement: placed("published"),
  counts: { submitted: 1 },
  latest,
  ...changes,
});
