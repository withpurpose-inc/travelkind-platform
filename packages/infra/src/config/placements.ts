// Core's use cases for placements, wired to the app's own database and queue.
import { randomUUID } from "node:crypto";
import {
  developPlacements,
  MAX_MEDIA_PIXELS,
  placementImages,
  readPlacements,
  reviewPlacements,
  tellChangesRequested,
  tellPublished,
  tellSubmitted,
  volunteerFeeNote,
  type JobQueue,
  type NotificationRepository,
  type ObjectStorage,
  type Role,
  type Transaction,
} from "@travelkind/core";
import { createSharpImageProcessor } from "../adapters/images/sharp";
import {
  createAuditLog,
  createContentRepository,
  createMediaRepository,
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
  // Where images are kept: none where none is set up, and then none are taken.
  storage?: ObjectStorage;
}>;

export function placementUseCases(dependencies: Dependencies) {
  const { transaction, notifications, jobs, onMessageQueued, storage } = dependencies;
  const placements = createPlacementRepository();
  const organisations = createOrganisationRepository();
  const audit = createAuditLog();
  const media = createMediaRepository();
  const users = createUserRepository();
  const onSubmitted = tellSubmitted({ users, notifications, jobs });
  const onChangesRequested = tellChangesRequested({ users, notifications, jobs });
  const onPublished = tellPublished({ users, notifications, jobs });
  const develop = developPlacements({
    transaction,
    placements,
    organisations,
    media,
    audit,
    onSubmitted,
  });
  const review = reviewPlacements({
    transaction,
    placements,
    audit,
    storage,
    onChangesRequested,
    onPublished,
  });
  const images = placementImages({
    transaction,
    placements,
    organisations,
    media,
    audit,
    work: storage && {
      storage,
      images: createSharpImageProcessor({ maxPixels: MAX_MEDIA_PIXELS }),
      newId: randomUUID,
    },
  });
  return {
    ...develop,
    images,
    async submit(...given: Parameters<typeof develop.submit>) {
      const result = await develop.submit(...given);
      if (result.outcome === "submitted") onMessageQueued();
      return result;
    },
    ...readPlacements({ transaction, placements, organisations, media, storage }),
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
