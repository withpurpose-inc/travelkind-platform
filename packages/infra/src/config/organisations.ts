// Core's use cases for Host organisations, wired to the app's own database and
// queue.
import {
  ownOrganisation,
  readOrganisation,
  manageConditions,
  saveDetails,
  signConditions,
  signingRecords,
  tellActivated,
  tellDetailsCompleted,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import {
  createAgreementRepository,
  createAuditLog,
  createConditionsRepository,
  createOrganisationRepository,
  createUserRepository,
} from "@travelkind/db";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  // Told that a message's job is saved, so that it need not wait for the next run.
  onMessageQueued: () => void;
}>;

export function organisationUseCases({
  transaction,
  notifications,
  jobs,
  onMessageQueued,
}: Dependencies) {
  const organisations = createOrganisationRepository();
  const agreements = createAgreementRepository();
  const onCompleted = tellDetailsCompleted({
    users: createUserRepository(),
    notifications,
    jobs,
  });
  const users = createUserRepository();
  const audit = createAuditLog();
  const conditions = createConditionsRepository();
  const save = saveDetails({ transaction, organisations, audit, onCompleted });
  const sign = signConditions({
    transaction,
    organisations,
    conditions,
    agreements,
    audit,
    onSigned: tellActivated({ users, notifications, jobs }),
  });
  return {
    async save(...given: Parameters<typeof save>) {
      const result = await save(...given);
      if (result.outcome === "saved") onMessageQueued();
      return result;
    },
    async sign(...given: Parameters<typeof sign>) {
      const result = await sign(...given);
      if (result.outcome === "signed") onMessageQueued();
      return result;
    },
    ...signingRecords({ transaction, organisations, agreements, conditions }),
    conditions: manageConditions({ transaction, conditions, audit }),
    own: ownOrganisation({ transaction, organisations }),
    read: readOrganisation({ transaction, organisations }),
  };
}
