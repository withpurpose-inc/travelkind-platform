// Core's use cases for placements, wired to the app's own database and queue.
import {
  developPlacements,
  readPlacements,
  reviewPlacements,
  tellSubmitted,
  volunteerFeeNote,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import {
  createAuditLog,
  createContentRepository,
  createOrganisationRepository,
  createPlacementRepository,
  createUserRepository,
} from "@travelkind/db";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  // Told that a message's job is saved, so that it need not wait for the next run.
  onMessageQueued: () => void;
}>;

export function placementUseCases(dependencies: Dependencies) {
  const { transaction, notifications, jobs, onMessageQueued } = dependencies;
  const placements = createPlacementRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  const onSubmitted = tellSubmitted({ users: createUserRepository(), notifications, jobs });
  const develop = developPlacements({
    transaction,
    placements,
    organisations,
    audit,
    onSubmitted,
  });
  return {
    ...develop,
    async submit(...given: Parameters<typeof develop.submit>) {
      const result = await develop.submit(...given);
      if (result.outcome === "submitted") onMessageQueued();
      return result;
    },
    ...readPlacements({ transaction, placements, organisations }),
    review: reviewPlacements({ transaction, placements, audit }),
    feeNote: volunteerFeeNote({ transaction, content: createContentRepository() }),
  };
}
