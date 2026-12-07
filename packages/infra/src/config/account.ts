// Core's sign-in use cases, wired to the app's own database, queue and auth
// provider.
import {
  askForCode,
  askForNewAddressCode,
  confirmCode,
  confirmNewAddress,
  confirmSecondStep,
  currentSession,
  newBackupCodes,
  replaceSecondStep,
  signOutElsewhere,
  ownAccount,
  passSecondStep,
  register,
  saveName,
  signOut,
  startSecondStep,
  type AccountDependencies,
  type AuthProvider,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import {
  createAuditLog,
  createAuthIdentityRepository,
  createInvitationRepository,
  createRateLimiter,
  createUserRepository,
} from "@travelkind/db";

type Dependencies = Readonly<{
  auth: AuthProvider;
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  onMessageQueued: AccountDependencies["onMessageQueued"];
}>;

export function accountUseCases(given: Dependencies) {
  const dependencies: AccountDependencies = {
    ...given,
    users: createUserRepository(),
    identities: createAuthIdentityRepository(),
    invitations: createInvitationRepository(),
    limiter: createRateLimiter(given.transaction),
    audit: createAuditLog(),
    now: () => new Date(),
  };
  return {
    register: register(dependencies),
    askForCode: askForCode(dependencies),
    confirmCode: confirmCode(dependencies),
    currentSession: currentSession(dependencies),
    ownAccount: ownAccount(dependencies),
    saveName: saveName(dependencies),
    signOutElsewhere: signOutElsewhere(dependencies),
    newBackupCodes: newBackupCodes(dependencies),
    replaceSecondStep: replaceSecondStep(dependencies),
    askForNewAddressCode: askForNewAddressCode(dependencies),
    confirmNewAddress: confirmNewAddress(dependencies),
    signOut: signOut(dependencies),
    startSecondStep: startSecondStep(dependencies),
    confirmSecondStep: confirmSecondStep(dependencies),
    passSecondStep: passSecondStep(dependencies),
  };
}
