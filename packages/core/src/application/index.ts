// Applications: what they are, who may do what with them, and what moves them.
export type { Application, ApplicationChange, SupportNote } from "./model";
export {
  ACTIVE_STATUSES,
  APPLICATION_STATUSES,
  CONTACT_SHARED_STATUSES,
  isSent,
  statusAfter as applicationStatusAfter,
  type ApplicationAction,
  type ApplicationStatus,
} from "./state";
export { mayApply, mayDecide, mayReadCandidates, mayReviewApplications } from "./policy";
export { referenceOf as applicationReference } from "./reference";
export { applicationForm } from "./form";
export { applicationFormFor } from "./question";
export { applicationStanding, type Standing } from "./standing";
export {
  tellOfApplication,
  type ApplicationEvent,
  type LinksTo,
  type TellOfApplication,
} from "./tell";
export type {
  AdminScope,
  ApplicationCounts,
  ApplicationQuery,
  ApplicationRepository,
  ApplicationScope,
  NewApplication,
} from "./repository";
export type { ApplicationRefusal, Shown as ShownApplication } from "./change";
export {
  applyToPlacements,
  type ApplicationSubmission,
  type DiscardApplicationResult,
  type SaveApplicationResult,
  type StartResult,
  type SubmitApplicationResult,
} from "./apply";
export { commitToPlacements, type CommitResult } from "./commit";
export { decideOnApplications, type DecideResult } from "./decide";
export { respondToApplications, type RespondResult } from "./respond";
export { supportNotes, type AddNoteResult } from "./note";
export {
  readApplications,
  type Candidate,
  type Contact,
  type OwnApplication,
  type ReviewedApplication,
  type Which,
} from "./read";
