// Core's use cases for placements, wired to the app's own database and queue.
import {
  developPlacements,
  readPlacements,
  reviewPlacements,
  tellChangesRequested,
  tellPublished,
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
  const users = createUserRepository();
  const onSubmitted = tellSubmitted({ users, notifications, jobs });
  const onChangesRequested = tellChangesRequested({ users, notifications, jobs });
  const onPublished = tellPublished({ users, notifications, jobs });
  const develop = developPlacements({
    transaction,
    placements,
    organisations,
    audit,
    onSubmitted,
  });
  const review = reviewPlacements({
    transaction,
    placements,
    audit,
    onChangesRequested,
    onPublished,
  });
  return {
    ...develop,
    async submit(...given: Parameters<typeof develop.submit>) {
      const result = await develop.submit(...given);
      if (result.outcome === "submitted") onMessageQueued();
      return result;
    },
    ...readPlacements({ transaction, placements, organisations }),
    review: {
      ...review,
      async requestChanges(...given: Parameters<typeof review.requestChanges>) {
        const result = await review.requestChanges(...given);
        if (result.outcome === "reviewed") onMessageQueued();
        return result;
      },
      async approveAndPublish(...given: Parameters<typeof review.approveAndPublish>) {
        const result = await review.approveAndPublish(...given);
        if (result.outcome === "reviewed") onMessageQueued();
        return result;
      },
    },
    feeNote: volunteerFeeNote({ transaction, content: createContentRepository() }),
  };
}
