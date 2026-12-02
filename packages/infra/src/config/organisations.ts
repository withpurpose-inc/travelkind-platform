// Core's use cases for Host organisations, wired to the app's own database and
// queue.
import {
  ownOrganisation,
  readOrganisation,
  saveDetails,
  tellDetailsCompleted,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import { createAuditLog, createOrganisationRepository, createUserRepository } from "@travelkind/db";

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
  const onCompleted = tellDetailsCompleted({ users: createUserRepository(), notifications, jobs });
  const save = saveDetails({ transaction, organisations, audit: createAuditLog(), onCompleted });
  return {
    async save(...given: Parameters<typeof save>) {
      const result = await save(...given);
      if (result.outcome === "saved") onMessageQueued();
      return result;
    },
    own: ownOrganisation({ transaction, organisations }),
    read: readOrganisation({ transaction, organisations }),
  };
}
