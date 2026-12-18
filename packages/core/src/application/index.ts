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
export { applicantNameOf } from "./applicant";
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
  PlacementTally,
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
export { readApplications } from "./read";
export type { ListedApplication, Overview, ReviewedApplication, SignedNote } from "./review";
export {
  overviewCriteriaOf,
  SENT_STATUSES,
  type OverviewCriteria,
  type RawOverviewCriteria,
} from "./criteria";
export type { AppliedTo, MyApplication, MyListed } from "./mine";
export type { Candidate, CandidateGroup } from "./candidates";
export type { Contact, Which } from "./reading";
