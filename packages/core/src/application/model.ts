// An application a Volunteer makes to a placement (docs/03 §3).
import type { Answers } from "../content";
import type { ApplicationStatus } from "./state";

export type Application = Readonly<{
  id: string;
  // Moves on each change, so that a change based on an older one is refused.
  version: number;
  placementId: string;
  volunteerId: string;
  // Counts up across every application: what its reference is made from.
  number: number;
  status: ApplicationStatus;
  // Every answer on the application form, by field key. Never logged, never public.
  answers: Answers;
  // The version of the form as it was at the latest save.
  formVersion: number;
  // The approved submission of the placement the Volunteer applied to.
  placementSubmissionId: string;
  submittedAt?: Date;
  // When the Host selected or did not select.
  hostDecidedAt?: Date;
  // When the Volunteer committed, declined or withdrew.
  volunteerDecidedAt?: Date;
  // What the Host told the Volunteer with the decision.
  decisionMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export type ApplicationChange = Partial<
  Pick<
    Application,
    | "status"
    | "answers"
    | "formVersion"
    | "placementSubmissionId"
    | "submittedAt"
    | "hostDecidedAt"
    | "volunteerDecidedAt"
    | "decisionMessage"
  >
>;

// What an Admin writes about an application, for Admin alone.
export type SupportNote = Readonly<{
  id: string;
  applicationId: string;
  adminUserId: string;
  body: string;
  createdAt: Date;
}>;
