// Who a user is, which roles they hold, what they may do, and the rules for
// signing in.
export { asciiAddress, normaliseEmail } from "./email";
export type { Actor, AuthIdentity, ProviderSubject, Scope, User, UserDraft } from "./model";
export { holdsRole, type Policy } from "./policy";
export { typedCode } from "./code";
export { LONGEST_NAME, typedName, type TypedName } from "./name";
export { typedAddress } from "./typed-address";
export type { AuthIdentityRepository, UserRepository } from "./repository";
export {
  byRank,
  isRegistrationRole,
  REGISTRATION_ROLES,
  ROLES,
  type RegistrationRole,
  type Role,
} from "./roles";
export { rolesOfAccount } from "./roles-of-account";
export {
  LONGEST_SIGN_IN_SECONDS,
  RECENT_SIGN_IN_SECONDS,
  SECOND_STEP,
  SIGN_IN_CODE,
  SIGN_IN_RATE_LIMITS,
  signInSeconds,
} from "./sign-in-rules";
