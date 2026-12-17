// Host organisations: what they are, who may do what with them, and how their
// details are saved.
export {
  MEMBER_ROLES,
  type MemberRole,
  type Organisation,
  type OrganisationDetails,
} from "./model";
export { mayCreateOrganisation, mayEditDetails, mayReadOrganisation, maySign } from "./policy";
export { hostReach, organisationOf } from "./of-actor";
export { ownOrganisation, readOrganisation, type OwnOrganisation } from "./read";
export { recomputeStatuses } from "./recompute";
export type { OrganisationRepository, OrganisationScope } from "./repository";
export { tellActivated } from "./activated";
export type { Agreement, AgreementDraft, AgreementRepository } from "./agreement";
export { tellDetailsCompleted } from "./completed";
export { signingRecords } from "./records";
export { signConditions, type SignResult, type Signed, type Signing } from "./sign";
export { saveDetails, type DetailsCompleted, type SaveDetailsResult } from "./save-details";
export { ORGANISATION_STATUSES, statusFor, type OrganisationStatus } from "./state";
